'use server';

import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { Prisma, TopicSource, TopicStatus } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { sanitizeCellForCsv } from '@/lib/csv-sanitize';
import { deriveMappedPoCodes } from '@/lib/engine';
import { evaluateRules } from '@/lib/rules';
import {
  purgeFinallyDeletedTopics,
  readAllFinallyDeletedTopicIds,
} from '@/app/actions/project-lifecycle';
import {
  readProjectInvitationState,
  DEFAULT_INVITATION_BATCH_ID,
} from '@/lib/project-invitation';

// ----------------------------------------------------
// 1. Get Confirmed Topics for Admin Ledger
// ----------------------------------------------------
export async function getAdminConfirmedTopicsAction(params?: {
  query?: string;
  category?: string;
  source?: string;
  theme?: string;
  status?: string;
  sortBy?: 'TOPIC' | 'SUPERVISOR';
  page?: number;
  pageSize?: number;
}) {
  const session = await auth();
  if (!session?.user || (session.user as { role?: string }).role !== 'ADMIN') {
    return { error: 'Unauthorized: Only Project Committee Admins can access confirmed topics ledger.' };
  }

  const {
    query = '',
    category = 'ALL',
    source = 'ALL',
    theme = 'ALL',
    status = 'CONFIRMED',
    sortBy = 'TOPIC',
    page = 1,
    pageSize = 20,
  } = params || {};

  try {
    await purgeFinallyDeletedTopics();
    const deletedTopicIds = await readAllFinallyDeletedTopicIds();

    const where: Prisma.TopicWhereInput = {};
    if (deletedTopicIds.length > 0) {
      where.id = { notIn: deletedTopicIds };
    }

    if (status === 'ACTIVE') {
      where.status = { in: [TopicStatus.CONFIRMED, TopicStatus.ALLOTTED] };
    } else if (status && status !== 'ALL') {
      where.status = status as TopicStatus;
    }

    if (source && source !== 'ALL') {
      where.source = source as TopicSource;
    }

    if (category && category !== 'ALL') {
      where.category = {
        equals: category,
        mode: 'insensitive',
      };
    }

    if (theme && theme !== 'ALL') {
      where.domain = {
        equals: theme,
        mode: 'insensitive',
      };
    }

    if (query && query.trim().length > 0) {
      const q = query.trim();
      where.OR = [
        { code: { contains: q, mode: 'insensitive' } },
        { title: { contains: q, mode: 'insensitive' } },
        { domain: { contains: q, mode: 'insensitive' } },
        { proposer: { name: { contains: q, mode: 'insensitive' } } },
        { groups: { some: { supervisor: { name: { contains: q, mode: 'insensitive' } } } } },
      ];
    }

    const skip = (Math.max(1, page) - 1) * pageSize;
    const take = pageSize;

    const [totalCount, topics, totalConfirmed, totalDraft, totalAllotted, totalArchived, activeSubmittedTopics] = await Promise.all([
      prisma.topic.count({ where }),
      prisma.topic.findMany({
        where,
        skip,
        take,
        orderBy:
          sortBy === 'SUPERVISOR'
            ? [{ proposer: { name: 'asc' } }, { code: 'asc' }]
            : { code: 'asc' },
        include: {
          proposer: {
            select: { id: true, name: true, email: true, maxGroupLoad: true },
          },
          sdgs: {
            include: { sdg: true },
          },
          attributes: {
            include: { attribute: true },
          },
          groups: {
            select: {
              id: true,
              number: true,
              supervisor: { select: { id: true, name: true, email: true, maxGroupLoad: true } },
            },
          },
        },
      }),
      prisma.topic.count({ where: { status: TopicStatus.CONFIRMED } }),
      prisma.topic.count({ where: { status: TopicStatus.DRAFT } }),
      prisma.topic.count({ where: { status: TopicStatus.ALLOTTED } }),
      prisma.topic.count({ where: { status: TopicStatus.ARCHIVED } }),
      prisma.topic.findMany({
        where,
        select: {
          proposer: {
            select: { id: true, maxGroupLoad: true },
          },
          groups: {
            select: {
              supervisor: { select: { id: true, maxGroupLoad: true } },
            },
          },
        },
      }),
    ]);

    // Sum maxGroupLoad once per unique supervisor who has at least one confirmed/allotted topic
    const submittedSupervisorCapacityMap = new Map<string, number>();
    for (const t of activeSubmittedTopics) {
      const sup = t.proposer || t.groups?.[0]?.supervisor || null;
      if (sup?.id && !submittedSupervisorCapacityMap.has(sup.id)) {
        submittedSupervisorCapacityMap.set(sup.id, sup.maxGroupLoad ?? 2);
      }
    }
    const totalSubmittedCapacity = Array.from(submittedSupervisorCapacityMap.values()).reduce(
      (sum, cap) => sum + cap,
      0
    );
    const submittedSupervisorsCount = submittedSupervisorCapacityMap.size;

    return {
      topics,
      totalCount,
      page,
      pageSize,
      totalPages: Math.ceil(totalCount / pageSize),
      totalSubmittedCapacity,
      submittedSupervisorsCount,
      counts: {
        confirmed: totalConfirmed,
        draft: totalDraft,
        allotted: totalAllotted,
        archived: totalArchived,
      },
    };
  } catch (err) {
    return { error: `Failed to load confirmed topics: ${(err as Error).message}` };
  }
}

// ----------------------------------------------------
// 2. Update Topic Status Action (Admin Only)
// ----------------------------------------------------
export async function updateTopicStatusAction(topicId: string, newStatus: TopicStatus) {
  const session = await auth();
  if (!session?.user?.id || (session.user as { role?: string }).role !== 'ADMIN') {
    return { error: 'Unauthorized.' };
  }

  try {
    const updated = await prisma.topic.update({
      where: { id: topicId },
      data: { status: newStatus },
      select: { id: true, code: true, title: true, status: true },
    });

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'UPDATE_TOPIC_STATUS',
        entity: 'Topic',
        entityId: topicId,
        payload: {
          code: updated.code,
          newStatus,
        },
      },
    });

    revalidatePath('/admin/confirmed');
    revalidatePath('/faculty/topics');
    return { success: true, topic: updated };
  } catch (err) {
    return { error: `Failed to update topic status: ${(err as Error).message}` };
  }
}

// ----------------------------------------------------
// 3. Export Student-Facing Topics Payload Action (Sanitized)
// ----------------------------------------------------
export async function exportStudentTopicsDataAction(
  sortBy: 'TOPIC' | 'SUPERVISOR' = 'TOPIC'
) {
  const session = await auth();
  if (!session?.user || (session.user as { role?: string }).role !== 'ADMIN') {
    return { error: 'Unauthorized: Only Project Committee Admins can generate catalog exports.' };
  }

  try {
    // Determine active batch number for the catalogue header
    let batchId = DEFAULT_INVITATION_BATCH_ID;
    try {
      const invState = await readProjectInvitationState();
      if (invState.batchId) {
        batchId = invState.batchId;
      } else {
        const activeBatch = await prisma.batch.findFirst({
          where: { active: true },
          orderBy: { id: 'desc' },
          select: { id: true },
        });
        if (activeBatch?.id) batchId = activeBatch.id;
      }
    } catch {
      // Fallback to default batch ID if settings/batch lookup is unavailable
    }

    // Only export CONFIRMED or ALLOTTED topics for student catalogue
    const topics = await prisma.topic.findMany({
      where: {
        status: { in: [TopicStatus.CONFIRMED, TopicStatus.ALLOTTED] },
      },
      orderBy:
        sortBy === 'SUPERVISOR'
          ? [{ proposer: { name: 'asc' } }, { code: 'asc' }]
          : { code: 'asc' },
      include: {
        proposer: {
          select: { id: true, name: true, email: true, maxGroupLoad: true },
        },
        sdgs: {
          include: { sdg: true },
        },
        attributes: {
          include: { attribute: true },
        },
      },
    });

    // Compute unique participating supervisors and their total capacity
    const supervisorSummaryMap = new Map<
      string,
      { name: string; capacity: number; topicsCount: number }
    >();
    for (const t of topics) {
      const supId = t.proposer?.id || `name:${t.proposer?.name || 'Department Committee'}`;
      const supName = t.proposer?.name || 'Department Committee';
      const supCap = t.proposer ? (t.proposer.maxGroupLoad ?? 2) : 0;
      const existing = supervisorSummaryMap.get(supId);
      if (existing) {
        existing.topicsCount += 1;
      } else {
        supervisorSummaryMap.set(supId, {
          name: supName,
          capacity: supCap,
          topicsCount: 1,
        });
      }
    }
    const supervisorSummary = Array.from(supervisorSummaryMap.values());
    const totalSubmittedCapacity = supervisorSummary.reduce((sum, s) => sum + s.capacity, 0);
    const submittedSupervisorsCount = supervisorSummary.length;

    // Transform into clean student-facing records
    // Decision 3: Supervisor name is included.
    // Rule 2 & Decision 5: Never include student personal data.
    const sanitizedRows = topics.map((t) => {
      const supervisorName = t.proposer?.name || 'Department Committee';
      const supervisorCapacity = t.proposer ? (t.proposer.maxGroupLoad ?? 2) : null;
      const sdgList = t.sdgs.map((s) => `SDG ${s.sdgId} (${s.target || 'General'})`).join('; ');
      const effectiveAttrs =
        t.attributes && t.attributes.length > 0
          ? t.attributes
          : Object.entries(
              evaluateRules(t.title, `${t.description || ''} ${t.domain || ''}`, t.tags || []).levels
            ).map(([code, level]) => ({
              level,
              attribute: { code, kind: code.slice(0, 2), title: code },
            }));
      const allAttrsStr = effectiveAttrs
        .filter((a) => a.level >= 1)
        .map((a) => `${a.attribute.code} (L${a.level})`)
        .join(', ');
      const poStr = deriveMappedPoCodes(effectiveAttrs).join(', ');

      return {
        code: sanitizeCellForCsv(t.code),
        title: sanitizeCellForCsv(t.title),
        category: sanitizeCellForCsv(t.category),
        source: sanitizeCellForCsv(t.source === 'UG_RESEARCH' ? 'UG Research' : t.source),
        supervisor: sanitizeCellForCsv(supervisorName),
        supervisorCapacity,
        domain: sanitizeCellForCsv(t.domain || 'General ECE'),
        organization: sanitizeCellForCsv(t.organization || 'HITK Department of ECE'),
        sdgs: sanitizeCellForCsv(sdgList || 'None Specified'),
        complexityWp: sanitizeCellForCsv(
          `${allAttrsStr || 'Baseline'}${poStr ? ` | POs: ${poStr}` : ''}`
        ),
        description: sanitizeCellForCsv(t.description || ''),
      };
    });

    return {
      rows: sanitizedRows,
      count: sanitizedRows.length,
      batchId,
      totalSubmittedCapacity,
      submittedSupervisorsCount,
      supervisorSummary,
    };
  } catch (err) {
    return { error: `Failed to generate export data: ${(err as Error).message}` };
  }
}

// ----------------------------------------------------
// 3. Toggle Confirmed Topic Editable Permission by Admin
// ----------------------------------------------------
export async function toggleTopicEditableByAdminAction(topicId: string, editable: boolean) {
  const session = await auth();
  if (!session?.user?.id || (session.user as { role?: string }).role !== 'ADMIN') {
    return { error: 'Unauthorized: Only Project Committee Admins can grant or revoke topic edit permission.' };
  }

  try {
    const existing = await prisma.topic.findUnique({
      where: { id: topicId },
      select: { id: true, code: true, title: true, status: true },
    });

    if (!existing) {
      return { error: 'Topic not found.' };
    }

    const updated = await prisma.topic.update({
      where: { id: topicId },
      data: { editUnlockedByAdmin: editable },
      select: { id: true, code: true, editUnlockedByAdmin: true },
    });

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'TOGGLE_CONFIRMED_TOPIC_EDITABLE',
        entity: 'Topic',
        entityId: existing.id,
        payload: {
          code: existing.code,
          editable,
        },
      },
    });

    revalidatePath('/admin/confirmed');
    revalidatePath('/faculty/my-topics');
    revalidatePath('/faculty/topics');

    return {
      success: true,
      topic: updated,
      message: editable
        ? `Editing unlocked for ${existing.code}. The supervisor can now edit this confirmed project.`
        : `Editing locked for ${existing.code}.`,
    };
  } catch (err) {
    return { error: `Failed to update edit permission: ${(err as Error).message}` };
  }
}
