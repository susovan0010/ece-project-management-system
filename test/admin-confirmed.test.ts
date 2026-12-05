// ========================================================
// ECE Capstone Project Management System - Admin Confirmed & Exports Tests
// Verifies CSV formula sanitization, supervisor attribution,
// role-based access control, and student PII omission in export schemas.
// ========================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/auth', () => ({
  auth: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

import {
  getAdminConfirmedTopicsAction,
  exportStudentTopicsDataAction,
  updateTopicStatusAction,
  toggleTopicEditableByAdminAction,
  updateIncludedSupervisorsAction,
} from '../app/actions/admin-confirmed';
import {
  generateCatalogueShareLinkAction,
  revokeCatalogueShareLinkAction,
  validateCatalogueShareToken,
} from '../app/actions/catalogue-share';
import { sanitizeCellForCsv } from '../lib/csv-sanitize';
import { prisma } from '../lib/prisma';
import { auth } from '@/auth';

describe('Admin Confirmed Topics: Security & CSV Injection Prevention', () => {
  it('escapes leading dangerous formula characters (=, +, -, @) with a leading single quote', () => {
    expect(sanitizeCellForCsv('=SUM(A1:A10)')).toBe("'=SUM(A1:A10)");
    expect(sanitizeCellForCsv('+cmd|/C calc')).toBe("'+cmd|/C calc");
    expect(sanitizeCellForCsv('-123+cmd')).toBe("'-123+cmd");
    expect(sanitizeCellForCsv('@SUM(1,2)')).toBe("'@SUM(1,2)");
  });

  it('preserves normal safe strings without modification', () => {
    expect(sanitizeCellForCsv('SIH26001')).toBe('SIH26001');
    expect(sanitizeCellForCsv('Design of 5G Microstrip Patch Antenna')).toBe(
      'Design of 5G Microstrip Patch Antenna'
    );
    expect(sanitizeCellForCsv('')).toBe('');
    expect(sanitizeCellForCsv(null)).toBe('');
  });
});

describe('Admin Confirmed Topics: Role Isolation', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects FACULTY user from accessing admin confirmed topics ledger', async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: 'faculty-1', role: 'FACULTY', email: 'prof@heritageit.edu' },
    } as any);

    const res = await getAdminConfirmedTopicsAction();
    expect(res.error).toBeDefined();
    expect(res.error).toContain('Unauthorized');
  });

  it('rejects FACULTY user from generating student catalog export', async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: 'faculty-1', role: 'FACULTY', email: 'prof@heritageit.edu' },
    } as any);

    const res = await exportStudentTopicsDataAction();
    expect(res.error).toBeDefined();
    expect(res.error).toContain('Unauthorized');
  });
});

describe('Admin Confirmed Topics: Export Attribution & Zero-PII Compliance', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('includes supervisor attribution (Decision 3) and omits any student contact data (Rule 2 & Decision 5)', async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: 'admin-1', role: 'ADMIN', email: 'admin@heritageit.edu' },
    } as any);

    const mockTopics = [
      {
        id: 't-1',
        code: 'SIH26001',
        title: 'Smart Solar Telemetry',
        category: 'Hardware',
        source: 'SIH',
        domain: 'IoT & Renewable',
        organization: 'MNRE',
        description: 'Sanitized abstract text under 500 words.',
        proposer: {
          id: 'fac-soumyo',
          name: 'Dr. Soumyo Chatterjee',
          email: 'soumyo@heritageit.edu',
          maxGroupLoad: 2,
        },
        sdgs: [{ sdgId: 7, target: '7.2', sdg: { title: 'Affordable and Clean Energy' } }],
        attributes: [
          { level: 3, attribute: { code: 'WP1', kind: 'WP', title: 'Knowledge Depth' } },
        ],
      },
    ];

    vi.spyOn(prisma.topic, 'findMany').mockResolvedValue(mockTopics as any);
    vi.spyOn(prisma.user, 'findMany').mockResolvedValue([
      { id: 'fac-soumyo', name: 'Dr. Soumyo Chatterjee', maxGroupLoad: 2 },
    ] as any);

    const res = await exportStudentTopicsDataAction();
    expect(res.error).toBeUndefined();
    expect(res.realTopicsCount).toBe(1);
    // 1 real topic + 1 placeholder (min 2 topics per supervisor)
    expect(res.rows?.length).toBe(2);

    const row = res.rows![0];
    // Decision 3: Supervisor Name displayed
    expect(row.supervisor).toBe('Dr. Soumyo Chatterjee');
    expect(row.code).toBe('SIH26001');

    // Rule 2 & Decision 5: No student rolls, phone numbers, or student emails
    const keys = Object.keys(row);
    expect(keys).not.toContain('studentName');
    expect(keys).not.toContain('roll');
    expect(keys).not.toContain('phone');
    expect(keys).not.toContain('studentEmail');
  });

  it('allows Admin to toggle editUnlockedByAdmin for confirmed topics and rejects non-Admins', async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: 'faculty-1', role: 'FACULTY' },
    } as any);
    const denied = await toggleTopicEditableByAdminAction('topic-1', true);
    expect(denied.error).toContain('Unauthorized');

    vi.mocked(auth).mockResolvedValue({
      user: { id: 'admin-1', role: 'ADMIN' },
    } as any);
    vi.spyOn(prisma.topic, 'findUnique').mockResolvedValue({
      id: 'topic-1',
      code: 'SIH26015',
      title: 'Geospatial Project',
      status: 'CONFIRMED',
    } as any);
    vi.spyOn(prisma.topic, 'update').mockResolvedValue({
      id: 'topic-1',
      code: 'SIH26015',
      editUnlockedByAdmin: true,
    } as any);
    vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({} as any);

    const res = await toggleTopicEditableByAdminAction('topic-1', true);
    expect(res.success).toBe(true);
    expect(res.topic?.editUnlockedByAdmin).toBe(true);
  });

  it('computes totalSubmittedCapacity across all registered FACULTY & ADMIN users regardless of topic submission', async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: 'admin-1', role: 'ADMIN' },
    } as any);

    vi.spyOn(prisma.setting, 'findMany').mockResolvedValue([] as any);
    vi.spyOn(prisma.setting, 'findUnique').mockResolvedValue(null as any);
    vi.spyOn(prisma.topic, 'count').mockResolvedValue(3 as any);
    vi.spyOn(prisma.topic, 'findMany').mockResolvedValueOnce([] as any);
    vi.spyOn(prisma.user, 'findMany').mockResolvedValueOnce([
      { id: 'fac-1', maxGroupLoad: 3 },
      { id: 'fac-2', maxGroupLoad: 2 },
      { id: 'admin-1', maxGroupLoad: 4 }, // admin with 0 topics still included
    ] as any);

    const res = await getAdminConfirmedTopicsAction();
    expect(res.error).toBeUndefined();
    expect(res.totalSubmittedCapacity).toBe(9);
    expect(res.submittedSupervisorsCount).toBe(3);
  });

  it('enlists all registered supervisors and generates placeholders to meet minimum 2 topics per supervisor', async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: 'admin-1', role: 'ADMIN' },
    } as any);

    vi.spyOn(prisma.setting, 'findMany').mockResolvedValue([] as any);
    vi.spyOn(prisma.setting, 'findUnique').mockResolvedValue(null as any);
    vi.spyOn(prisma.batch, 'findFirst').mockResolvedValue({ id: '2026-2028' } as any);
    vi.spyOn(prisma.user, 'findMany').mockResolvedValue([
      { id: 'fac-0', name: 'Dr. Zero Topics', maxGroupLoad: 2 },
      { id: 'fac-1', name: 'Dr. One Topic', maxGroupLoad: 3 },
      { id: 'admin-2', name: 'Prof. Two Topics Admin', maxGroupLoad: 4 },
    ] as any);
    vi.spyOn(prisma.topic, 'findMany').mockResolvedValue([
      {
        id: 't-1',
        code: 'FAC01',
        title: 'Topic by One-Topic Supervisor',
        category: 'Software',
        source: 'FACULTY',
        domain: 'AI',
        organization: 'HITK',
        description: 'Real project.',
        proposer: { id: 'fac-1', name: 'Dr. One Topic', email: 'one@hitk.edu', maxGroupLoad: 3 },
        sdgs: [],
        attributes: [{ level: 3, attribute: { code: 'WP1', kind: 'WP', title: 'K' } }],
      },
      {
        id: 't-2',
        code: 'ADM01',
        title: 'Admin Topic 1',
        category: 'Hardware',
        source: 'FACULTY',
        domain: 'VLSI',
        organization: 'HITK',
        description: 'Real admin project 1.',
        proposer: { id: 'admin-2', name: 'Prof. Two Topics Admin', email: 'adm@hitk.edu', maxGroupLoad: 4 },
        sdgs: [],
        attributes: [{ level: 3, attribute: { code: 'WP1', kind: 'WP', title: 'K' } }],
      },
      {
        id: 't-3',
        code: 'ADM02',
        title: 'Admin Topic 2',
        category: 'Hardware',
        source: 'FACULTY',
        domain: 'VLSI',
        organization: 'HITK',
        description: 'Real admin project 2.',
        proposer: { id: 'admin-2', name: 'Prof. Two Topics Admin', email: 'adm@hitk.edu', maxGroupLoad: 4 },
        sdgs: [],
        attributes: [{ level: 3, attribute: { code: 'WP1', kind: 'WP', title: 'K' } }],
      },
    ] as any);

    const res = await exportStudentTopicsDataAction('SUPERVISOR');
    expect(res.error).toBeUndefined();
    expect(res.totalSubmittedCapacity).toBe(9);
    expect(res.submittedSupervisorsCount).toBe(3);
    expect(res.realTopicsCount).toBe(3);
    // 2 placeholders for fac-0 + 1 placeholder for fac-1 + 3 real topics = 6 total rows
    expect(res.rows?.length).toBe(6);

    const zeroSupRows = res.rows!.filter((r) => r.supervisor === 'Dr. Zero Topics');
    expect(zeroSupRows).toHaveLength(2);
    expect(zeroSupRows.every((r) => r.isPlaceholder)).toBe(true);

    const oneSupRows = res.rows!.filter((r) => r.supervisor === 'Dr. One Topic');
    expect(oneSupRows).toHaveLength(2);
    expect(oneSupRows.filter((r) => r.isPlaceholder)).toHaveLength(1);
    expect(oneSupRows.find((r) => r.isPlaceholder)?.description).toContain('advised to discuss with the supervisor');

    const twoSupRows = res.rows!.filter((r) => r.supervisor === 'Prof. Two Topics Admin');
    expect(twoSupRows).toHaveLength(2);
    expect(twoSupRows.every((r) => !r.isPlaceholder)).toBe(true);
  });

  it('generates, validates, and revokes cryptographic catalogue share tokens (Admin only)', async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: 'faculty-1', role: 'FACULTY' },
    } as any);
    const denied = await generateCatalogueShareLinkAction('TOPIC');
    expect(denied.error).toContain('Unauthorized');

    vi.mocked(auth).mockResolvedValue({
      user: { id: 'admin-1', role: 'ADMIN', name: 'Prof. Admin' },
    } as any);
    let storedSetting: any = null;
    vi.spyOn(prisma.setting, 'upsert').mockImplementation((async ({ create }: any) => {
      storedSetting = { key: 'APPROVED_CATALOGUE_SHARE_LINK', value: create.value };
      return storedSetting;
    }) as any);
    vi.spyOn(prisma.setting, 'findUnique').mockImplementation((async () => storedSetting) as any);
    vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({} as any);

    const gen = await generateCatalogueShareLinkAction('SUPERVISOR');
    expect(gen.success).toBe(true);
    expect(gen.token).toHaveLength(64);

    const validCheck = await validateCatalogueShareToken(gen.token!);
    expect(validCheck.valid).toBe(true);
    expect(validCheck.sortBy).toBe('SUPERVISOR');

    const badCheck = await validateCatalogueShareToken('0'.repeat(64));
    expect(badCheck.valid).toBe(false);

    const rev = await revokeCatalogueShareLinkAction();
    expect(rev.success).toBe(true);
    const afterRevoke = await validateCatalogueShareToken(gen.token!);
    expect(afterRevoke.valid).toBe(false);
  });

  it('excludes deselected supervisors (e.g., on leave) from capacity, contribution list, and final catalogue', async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: 'admin-1', role: 'ADMIN', name: 'Prof. Admin' },
    } as any);

    const allUsers = [
      { id: 'fac-1', name: 'Dr. Active Faculty', email: 'active@hitk.edu', role: 'FACULTY', maxGroupLoad: 3 },
      { id: 'fac-leave', name: 'Dr. On Leave', email: 'leave@hitk.edu', role: 'FACULTY', maxGroupLoad: 4 },
    ];

    let exclusionSetting: any = null;
    vi.spyOn(prisma.user, 'findMany').mockResolvedValue(allUsers as any);
    vi.spyOn(prisma.setting, 'findMany').mockResolvedValue([] as any);
    vi.spyOn(prisma.setting, 'findUnique').mockImplementation((async ({ where }: any) => {
      if (where?.key === 'EXCLUDED_SUPERVISORS_FOR_CATALOGUE') return exclusionSetting;
      return null;
    }) as any);
    vi.spyOn(prisma.setting, 'upsert').mockImplementation((async ({ create }: any) => {
      exclusionSetting = { key: 'EXCLUDED_SUPERVISORS_FOR_CATALOGUE', value: create.value };
      return exclusionSetting;
    }) as any);
    vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({} as any);
    vi.spyOn(prisma.batch, 'findFirst').mockResolvedValue({ id: '2026-2028' } as any);
    vi.spyOn(prisma.topic, 'count').mockResolvedValue(1 as any);
    vi.spyOn(prisma.topic, 'findMany').mockResolvedValue([
      {
        id: 't-leave',
        code: 'LV01',
        title: 'Topic by Leave Faculty',
        category: 'Software',
        source: 'FACULTY',
        domain: 'AI',
        organization: 'HITK',
        description: 'Should be excluded.',
        proposer: { id: 'fac-leave', name: 'Dr. On Leave', email: 'leave@hitk.edu', maxGroupLoad: 4 },
        sdgs: [],
        attributes: [{ level: 3, attribute: { code: 'WP1', kind: 'WP', title: 'K' } }],
      },
    ] as any);

    // Exclude fac-leave by only including fac-1
    const updRes = await updateIncludedSupervisorsAction(['fac-1']);
    expect(updRes.success).toBe(true);
    expect(updRes.excludedCount).toBe(1);
    expect(updRes.includedCount).toBe(1);

    const ledgerRes = await getAdminConfirmedTopicsAction();
    expect(ledgerRes.totalSubmittedCapacity).toBe(3);
    expect(ledgerRes.submittedSupervisorsCount).toBe(1);

    const catRes = await exportStudentTopicsDataAction('TOPIC');
    expect(catRes.totalSubmittedCapacity).toBe(3);
    expect(catRes.submittedSupervisorsCount).toBe(1);
    expect(catRes.supervisorSummary?.some((s) => s.name === 'Dr. On Leave')).toBe(false);
    expect(catRes.rows?.some((r) => r.supervisor === 'Dr. On Leave')).toBe(false);
  });
});
