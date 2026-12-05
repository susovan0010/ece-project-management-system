import { prisma } from '@/lib/prisma';
import { TopicStatus } from '@prisma/client';
import { sanitizeCellForCsv } from '@/lib/csv-sanitize';
import { deriveMappedPoCodes } from '@/lib/engine';
import { evaluateRules } from '@/lib/rules';
import {
  readProjectInvitationState,
  DEFAULT_INVITATION_BATCH_ID,
} from '@/lib/project-invitation';
import { readAllFinallyDeletedTopicIds } from '@/app/actions/project-lifecycle';

export interface CatalogueTopicRow {
  code: string;
  title: string;
  category: string;
  source: string;
  supervisor: string;
  supervisorCapacity: number | null;
  domain: string;
  organization: string;
  sdgs: string;
  complexityWp: string;
  description: string;
  isPlaceholder?: boolean;
}

export interface CatalogueSupervisorSummary {
  name: string;
  capacity: number;
  topicsCount: number;
}

export interface ApprovedCatalogueData {
  rows: CatalogueTopicRow[];
  count: number;
  realTopicsCount: number;
  batchId: string;
  totalSubmittedCapacity: number;
  submittedSupervisorsCount: number;
  supervisorSummary: CatalogueSupervisorSummary[];
}

export const EXCLUDED_SUPERVISORS_SETTING_KEY = 'EXCLUDED_SUPERVISORS_FOR_CATALOGUE';

/**
 * Reads the list of excluded supervisor user IDs from Setting.
 * Storing exclusions ensures newly registered faculty default to included.
 */
export async function readExcludedSupervisorIds(): Promise<string[]> {
  try {
    const setting = await prisma.setting.findUnique({
      where: { key: EXCLUDED_SUPERVISORS_SETTING_KEY },
    });
    const val = setting?.value as { excludedUserIds?: unknown } | null;
    if (val && Array.isArray(val.excludedUserIds)) {
      return val.excludedUserIds.filter((id): id is string => typeof id === 'string');
    }
  } catch {
    // Fallback to empty exclusions
  }
  return [];
}

/**
 * Loads the sanitized, zero-PII approved capstone topic catalogue
 * for exports, authenticated portal viewing (/catalogue), and
 * revocable share links (/catalogue/[token]).
 *
 * Includes registered active FACULTY and ADMIN supervisors (excluding any
 * marked as excluded/on-leave by Admin) in capacity totals and the
 * contribution list, and enforces the minimum-2-topics rule.
 */
export async function getApprovedCatalogueData(
  sortBy: 'TOPIC' | 'SUPERVISOR' = 'TOPIC'
): Promise<ApprovedCatalogueData> {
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

  let deletedTopicIds: string[] = [];
  try {
    deletedTopicIds = await readAllFinallyDeletedTopicIds();
  } catch {
    deletedTopicIds = [];
  }

  let excludedSupervisorIds: string[] = [];
  try {
    excludedSupervisorIds = await readExcludedSupervisorIds();
  } catch {
    excludedSupervisorIds = [];
  }
  const excludedSet = new Set(excludedSupervisorIds);

  const [rawTopics, rawRegisteredSupervisors] = await Promise.all([
    prisma.topic.findMany({
      where: {
        status: { in: [TopicStatus.CONFIRMED, TopicStatus.ALLOTTED] },
        ...(deletedTopicIds.length > 0 ? { id: { notIn: deletedTopicIds } } : {}),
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
    }),
    prisma.user.findMany({
      where: {
        role: { in: ['FACULTY', 'ADMIN'] },
        active: true,
      },
      select: {
        id: true,
        name: true,
        maxGroupLoad: true,
      },
      orderBy: { name: 'asc' },
    }),
  ]);

  const registeredSupervisors = rawRegisteredSupervisors.filter((u) => !excludedSet.has(u.id));
  const topics = rawTopics.filter((t) => !t.proposer?.id || !excludedSet.has(t.proposer.id));

  // Seed map with ALL registered FACULTY & ADMIN users so even 0-topic supervisors are included
  const supervisorSummaryMap = new Map<string, CatalogueSupervisorSummary>();
  for (const u of registeredSupervisors) {
    supervisorSummaryMap.set(u.id, {
      name: u.name,
      capacity: u.maxGroupLoad ?? 2,
      topicsCount: 0,
    });
  }

  // Tally real confirmed/allotted topics per supervisor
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

  const supervisorSummary = Array.from(supervisorSummaryMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  const totalSubmittedCapacity = supervisorSummary.reduce((sum, s) => sum + s.capacity, 0);
  const submittedSupervisorsCount = supervisorSummary.length;

  const realRows: CatalogueTopicRow[] = topics.map((t) => {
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
      isPlaceholder: false,
    };
  });

  // Minimum 2 project topics required per registered supervisor:
  // - 0 submitted -> 2 placeholder entries
  // - 1 submitted -> 1 placeholder entry (so supervisor appears twice total)
  // - >= 2 submitted -> 0 placeholder entries
  const placeholderRows: CatalogueTopicRow[] = [];
  for (const sup of supervisorSummary) {
    const needed = Math.max(0, 2 - sup.topicsCount);
    for (let slot = 1; slot <= needed; slot++) {
      const slotNumber = sup.topicsCount + slot;
      placeholderRows.push({
        code: `TBD-${slotNumber}`,
        title: `Project Topic Not Submitted Yet (Minimum 2 Criterion — Slot ${slotNumber} of 2)`,
        category: 'Pending',
        source: 'Supervisor To Finalize',
        supervisor: sanitizeCellForCsv(sup.name),
        supervisorCapacity: sup.capacity,
        domain: 'To Be Decided With Supervisor',
        organization: 'HITK Department of ECE',
        sdgs: 'To Be Mapped Upon Registration',
        complexityWp: 'To Be Mapped Upon Registration',
        description: `${sup.name} did not submit this project topic yet. Students allotted to ${sup.name} are advised to discuss with the supervisor, and the supervisor must register the finalized project topic on the portal.`,
        isPlaceholder: true,
      });
    }
  }

  const combinedRows =
    sortBy === 'SUPERVISOR'
      ? [...realRows, ...placeholderRows].sort((a, b) => {
          const cmp = a.supervisor.localeCompare(b.supervisor);
          if (cmp !== 0) return cmp;
          if (Boolean(a.isPlaceholder) !== Boolean(b.isPlaceholder)) {
            return a.isPlaceholder ? 1 : -1;
          }
          return a.code.localeCompare(b.code);
        })
      : [...realRows, ...placeholderRows];

  return {
    rows: combinedRows,
    count: combinedRows.length,
    realTopicsCount: realRows.length,
    batchId,
    totalSubmittedCapacity,
    submittedSupervisorsCount,
    supervisorSummary,
  };
}
