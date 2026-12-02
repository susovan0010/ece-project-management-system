import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  getFacultyProductsAction,
  saveFacultyProductAction,
  getStudentProductsAction,
  saveStudentProductAction,
  getFacultyModelsAction,
  saveFacultyModelAction,
  getStudentModelsAction,
  saveStudentModelAction,
} from '@/app/actions/showcase';

vi.mock('@/auth', () => ({
  auth: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

let mockProducts: any[] = [];
let mockModels: any[] = [];
let mockGroups: any[] = [];
let mockTopics: any[] = [];
let mockStudents: any[] = [];
let mockUsers: any[] = [];

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: vi.fn().mockImplementation(({ where }: any) => {
        return mockUsers.find((u) => u.id === where.id) || null;
      }),
    },
    student: {
      findFirst: vi.fn().mockImplementation(({ where }: any) => {
        if (where?.OR) {
          for (const cond of where.OR) {
            if (cond.userId) {
              const s = mockStudents.find((st) => st.userId === cond.userId);
              if (s) return s;
            }
          }
        }
        return null;
      }),
    },
    topic: {
      findMany: vi.fn().mockImplementation(({ where }: any) => {
        if (where?.proposerId) {
          return mockTopics.filter((t) => t.proposerId === where.proposerId);
        }
        return mockTopics;
      }),
    },
    group: {
      findMany: vi.fn().mockImplementation(({ where }: any) => {
        if (where?.supervisorId) {
          return mockGroups.filter((g) => g.supervisorId === where.supervisorId);
        }
        if (where?.topicId?.in) {
          return mockGroups.filter((g) => where.topicId.in.includes(g.topicId));
        }
        return mockGroups;
      }),
      findFirst: vi.fn().mockImplementation(({ where }: any) => {
        return (
          mockGroups.find(
            (g) => g.id === where.id && (!where.supervisorId || g.supervisorId === where.supervisorId)
          ) || null
        );
      }),
    },
    showcaseProduct: {
      findMany: vi.fn().mockImplementation(() => [...mockProducts]),
      findUnique: vi.fn().mockImplementation(({ where }: any) => {
        return mockProducts.find((p) => p.id === where.id) || null;
      }),
      create: vi.fn().mockImplementation(({ data }: any) => {
        const item = {
          id: `prod-${mockProducts.length + 1}`,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        mockProducts.push(item);
        return item;
      }),
      update: vi.fn().mockImplementation(({ where, data }: any) => {
        const idx = mockProducts.findIndex((p) => p.id === where.id);
        if (idx >= 0) mockProducts[idx] = { ...mockProducts[idx], ...data };
        return mockProducts[idx];
      }),
      delete: vi.fn().mockImplementation(({ where }: any) => {
        mockProducts = mockProducts.filter((p) => p.id !== where.id);
        return {};
      }),
    },
    workingModel: {
      findMany: vi.fn().mockImplementation(() => [...mockModels]),
      findUnique: vi.fn().mockImplementation(({ where }: any) => {
        return mockModels.find((m) => m.id === where.id) || null;
      }),
      create: vi.fn().mockImplementation(({ data }: any) => {
        const item = {
          id: `mod-${mockModels.length + 1}`,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        mockModels.push(item);
        return item;
      }),
      update: vi.fn().mockImplementation(({ where, data }: any) => {
        const idx = mockModels.findIndex((m) => m.id === where.id);
        if (idx >= 0) mockModels[idx] = { ...mockModels[idx], ...data };
        return mockModels[idx];
      }),
      delete: vi.fn().mockImplementation(({ where }: any) => {
        mockModels = mockModels.filter((m) => m.id !== where.id);
        return {};
      }),
    },
  },
}));

import { auth } from '@/auth';

describe('Bidirectional Student <-> Supervisor Product & Model Sync', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockProducts = [];
    mockModels = [];

    mockUsers = [
      { id: 'fac-1', name: 'Dr. Susovan Mandal', role: 'FACULTY' },
      { id: 'stud-u1', name: 'Sourav Roy', role: 'STUDENT' },
      { id: 'stud-u2', name: 'Ananya Sen', role: 'STUDENT' },
      { id: 'stud-u3', name: 'Rohan Das', role: 'STUDENT' },
    ];

    const group1 = {
      id: 'group-1',
      number: 1,
      batchId: '2023-2027',
      topicId: 'topic-1',
      supervisorId: 'fac-1',
      isArchived: false,
      topic: { id: 'topic-1', code: 'SIH26015', title: 'Watershed AI', status: 'ALLOTTED' },
      supervisor: { id: 'fac-1', name: 'Dr. Susovan Mandal', email: 'susovan@heritageit.edu' },
      members: [
        { student: { name: 'Sourav Roy', roll: '12620003001' } },
        { student: { name: 'Ananya Sen', roll: '12620003002' } },
      ],
    };

    const group2 = {
      id: 'group-2',
      number: 2,
      batchId: '2023-2027',
      topicId: 'topic-2',
      supervisorId: 'fac-1',
      isArchived: false,
      topic: { id: 'topic-2', code: 'SIH26016', title: 'RISC-V Core', status: 'ALLOTTED' },
      supervisor: { id: 'fac-1', name: 'Dr. Susovan Mandal', email: 'susovan@heritageit.edu' },
      members: [{ student: { name: 'Rohan Das', roll: '12620003003' } }],
    };

    mockGroups = [group1, group2];
    mockTopics = [
      { id: 'topic-1', code: 'SIH26015', title: 'Watershed AI', status: 'ALLOTTED', proposerId: 'fac-1', groups: [group1] },
      { id: 'topic-2', code: 'SIH26016', title: 'RISC-V Core', status: 'ALLOTTED', proposerId: 'fac-1', groups: [group2] },
    ];

    mockStudents = [
      { id: 's1', userId: 'stud-u1', name: 'Sourav Roy', groups: [{ groupId: 'group-1', group: group1 }] },
      { id: 's2', userId: 'stud-u2', name: 'Ananya Sen', groups: [{ groupId: 'group-1', group: group1 }] },
      { id: 's3', userId: 'stud-u3', name: 'Rohan Das', groups: [{ groupId: 'group-2', group: group2 }] },
    ];
  });

  it('syncs Supervisor-created Product exclusively to members of the tagged group', async () => {
    (auth as any).mockResolvedValue({ user: { id: 'fac-1', role: 'FACULTY', name: 'Dr. Susovan Mandal' } });

    const saveRes = await saveFacultyProductAction({
      title: 'Edge Flood Sensor',
      description: 'Solar-powered LoRaWAN flood monitoring product.',
      category: 'Hardware Prototype',
      trlLevel: 7,
      taggedTopicIds: ['topic-1'],
    });
    expect(saveRes.success).toBe(true);

    // Group 1 member 1 sees it
    (auth as any).mockResolvedValue({ user: { id: 'stud-u1', role: 'STUDENT' } });
    const s1Res = await getStudentProductsAction();
    expect(s1Res.products?.length).toBe(1);
    expect(s1Res.products?.[0].title).toBe('Edge Flood Sensor');
    expect(s1Res.products?.[0].createdBySupervisor).toBe(true);

    // Group 1 member 2 sees it
    (auth as any).mockResolvedValue({ user: { id: 'stud-u2', role: 'STUDENT' } });
    const s2Res = await getStudentProductsAction();
    expect(s2Res.products?.length).toBe(1);

    // Group 2 member MUST NOT see it
    (auth as any).mockResolvedValue({ user: { id: 'stud-u3', role: 'STUDENT' } });
    const s3Res = await getStudentProductsAction();
    expect(s3Res.products?.length).toBe(0);
  });

  it('syncs Student-confirmed Product to groupmates and Supervisor, isolated from other groups', async () => {
    (auth as any).mockResolvedValue({ user: { id: 'stud-u1', role: 'STUDENT' } });

    const saveRes = await saveStudentProductAction({
      title: 'Smart Irrigation Controller',
      description: 'Automated soil moisture controller built by Group 1.',
      category: 'IoT / Embedded System',
      trlLevel: 6,
    });
    expect(saveRes.success).toBe(true);
    expect(mockProducts[0].groupId).toBe('group-1');

    // Group 1 groupmate sees it
    (auth as any).mockResolvedValue({ user: { id: 'stud-u2', role: 'STUDENT' } });
    const s2Res = await getStudentProductsAction();
    expect(s2Res.products?.length).toBe(1);

    // Group 2 student MUST NOT see it
    (auth as any).mockResolvedValue({ user: { id: 'stud-u3', role: 'STUDENT' } });
    const s3Res = await getStudentProductsAction();
    expect(s3Res.products?.length).toBe(0);

    // Supervisor sees it with submittedByStudent: true
    (auth as any).mockResolvedValue({ user: { id: 'fac-1', role: 'FACULTY' } });
    const facRes = await getFacultyProductsAction();
    expect(facRes.products?.length).toBe(1);
    expect(facRes.products?.[0].submittedByStudent).toBe(true);
  });

  it('syncs Working Models bidirectionally between Supervisor and Student within the same group only', async () => {
    // 1. Student 1 confirms a Working Model
    (auth as any).mockResolvedValue({ user: { id: 'stud-u1', role: 'STUDENT' } });
    const studSave = await saveStudentModelAction({
      title: 'Basys3 AES-128 Hardware Core',
      platform: 'FPGA',
      objective: 'Hardware acceleration of AES-128 encryption.',
      functionality: '10-round pipelined cipher on Artix-7.',
      componentsUsed: 'Xilinx Basys3, UART USB Bridge',
    });
    expect(studSave.success).toBe(true);
    expect(mockModels[0].groupId).toBe('group-1');

    // Supervisor sees student-submitted model
    (auth as any).mockResolvedValue({ user: { id: 'fac-1', role: 'FACULTY' } });
    const facView1 = await getFacultyModelsAction();
    expect(facView1.models?.length).toBe(1);
    expect(facView1.models?.[0].submittedByStudent).toBe(true);

    // 2. Supervisor creates a Working Model tagged to topic-2 (Group 2)
    const facSave = await saveFacultyModelAction({
      title: 'RV32I Soft-Core Prototype',
      platform: 'RISC-V',
      objective: '5-stage pipelined RISC-V processor.',
      functionality: 'Executes RV32I base integer instructions.',
      componentsUsed: 'Arty A7-35T, PMOD OLED',
      taggedTopicIds: ['topic-2'],
    });
    expect(facSave.success).toBe(true);

    // Group 2 student sees ONLY Group 2's model
    (auth as any).mockResolvedValue({ user: { id: 'stud-u3', role: 'STUDENT' } });
    const s3View = await getStudentModelsAction();
    expect(s3View.models?.length).toBe(1);
    expect(s3View.models?.[0].title).toBe('RV32I Soft-Core Prototype');

    // Group 1 student sees ONLY Group 1's model
    (auth as any).mockResolvedValue({ user: { id: 'stud-u2', role: 'STUDENT' } });
    const s2View = await getStudentModelsAction();
    expect(s2View.models?.length).toBe(1);
    expect(s2View.models?.[0].title).toBe('Basys3 AES-128 Hardware Core');
  });
});
