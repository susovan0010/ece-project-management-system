'use server';

import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { Prisma, TopicSource, TopicStatus } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import {
  getApprovedCatalogueData,
  readExcludedSupervisorIds,
  EXCLUDED_SUPERVISORS_SETTING_KEY,
} from '@/lib/catalogue';
import {
  purgeFinallyDeletedTopics,
  readAllFinallyDeletedTopicIds,
} from '@/app/actions/project-lifecycle';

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

    const [totalCount, topics, totalConfirmed, totalDraft, totalAllotted, totalArchived, registeredSupervisors] = await Promise.all([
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
      prisma.user.findMany({
        where: {
          role: { in: ['FACULTY', 'ADMIN'] },
          active: true,
        },
        select: { id: true, name: true, email: true, role: true, maxGroupLoad: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    const excludedIds = await readExcludedSupervisorIds();
    const excludedSet = new Set(excludedIds);

    const includedSupervisors = registeredSupervisors.filter((sup) => !excludedSet.has(sup.id));
    const totalSubmittedCapacity = includedSupervisors.reduce(
      (sum, sup) => sum + (sup.maxGroupLoad ?? 2),
      0
    );
    const submittedSupervisorsCount = includedSupervisors.length;

    return {
      topics,
      totalCount,
      page,
      pageSize,
      totalPages: Math.ceil(totalCount / pageSize),
      totalSubmittedCapacity,
      submittedSupervisorsCount,
      allRegisteredSupervisors: registeredSupervisors.map((sup) => ({
        id: sup.id,
        name: sup.name,
        email: sup.email,
        role: sup.role,
        maxGroupLoad: sup.maxGroupLoad ?? 2,
        included: !excludedSet.has(sup.id),
      })),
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
): Promise<Partial<import('@/lib/catalogue').ApprovedCatalogueData> & { error?: string }> {
  const session = await auth();
  if (!session?.user || (session.user as { role?: string }).role !== 'ADMIN') {
    return { error: 'Unauthorized: Only Project Committee Admins can generate catalog exports.' };
  }

  try {
    return await getApprovedCatalogueData(sortBy);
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

// ----------------------------------------------------
// 4. Update Included Supervisors for Catalogue & Capacity (Admin Only)
// ----------------------------------------------------
export async function updateIncludedSupervisorsAction(includedUserIds: string[]) {
  const session = await auth();
  if (!session?.user?.id || (session.user as { role?: string }).role !== 'ADMIN') {
    return { error: 'Unauthorized: Only Project Committee Admins can configure participating supervisors.' };
  }

  try {
    const allSupervisors = await prisma.user.findMany({
      where: {
        role: { in: ['FACULTY', 'ADMIN'] },
        active: true,
      },
      select: { id: true, name: true },
    });

    const includedSet = new Set(includedUserIds);
    const excludedUserIds = allSupervisors
      .filter((u) => !includedSet.has(u.id))
      .map((u) => u.id);

    const payload = {
      excludedUserIds,
      updatedAt: new Date().toISOString(),
      updatedByName: session.user.name || 'Project Committee Admin',
    };

    await prisma.setting.upsert({
      where: { key: EXCLUDED_SUPERVISORS_SETTING_KEY },
      update: { value: payload as any },
      create: { key: EXCLUDED_SUPERVISORS_SETTING_KEY, value: payload as any },
    });

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'UPDATE_INCLUDED_SUPERVISORS',
        entity: 'Setting',
        entityId: EXCLUDED_SUPERVISORS_SETTING_KEY,
        payload: {
          includedCount: allSupervisors.length - excludedUserIds.length,
          excludedCount: excludedUserIds.length,
        },
      },
    });

    revalidatePath('/admin/confirmed');
    revalidatePath('/catalogue');

    return {
      success: true,
      excludedCount: excludedUserIds.length,
      includedCount: allSupervisors.length - excludedUserIds.length,
      message: `Updated participating supervisors: ${allSupervisors.length - excludedUserIds.length} included, ${excludedUserIds.length} excluded.`,
    };
  } catch (err) {
    return { error: `Failed to update supervisor selection: ${(err as Error).message}` };
  }
}
