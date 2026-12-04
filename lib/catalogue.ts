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
}

export interface CatalogueSupervisorSummary {
  name: string;
  capacity: number;
  topicsCount: number;
}

export interface ApprovedCatalogueData {
  rows: CatalogueTopicRow[];
  count: number;
  batchId: string;
  totalSubmittedCapacity: number;
  submittedSupervisorsCount: number;
  supervisorSummary: CatalogueSupervisorSummary[];
}

/**
 * Loads the sanitized, zero-PII approved capstone topic catalogue
 * for exports, authenticated portal viewing (/catalogue), and
 * revocable share links (/catalogue/[token]).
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

  const topics = await prisma.topic.findMany({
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
  });

  const supervisorSummaryMap = new Map<string, CatalogueSupervisorSummary>();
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

  const rows: CatalogueTopicRow[] = topics.map((t) => {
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
    rows,
    count: rows.length,
    batchId,
    totalSubmittedCapacity,
    submittedSupervisorsCount,
    supervisorSummary,
  };
}
