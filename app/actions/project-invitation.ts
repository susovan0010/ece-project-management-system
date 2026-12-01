'use server';

import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import {
  PROJECT_INVITATION_SETTING_KEY,
  ProjectInvitationState,
  readProjectInvitationState,
} from '@/lib/project-invitation';

// Any signed-in user may read whether the invitation window is open.
export async function getProjectInvitationStatusAction(): Promise<{
  success: boolean;
  state?: ProjectInvitationState;
  error?: string;
}> {
  const session = await auth();
  if (!session?.user?.id) {
    return { success: false, error: 'Unauthorized: Please sign in.' };
  }
  try {
    return { success: true, state: await readProjectInvitationState() };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

// Only ADMIN can open / close the "Invite Project from Supervisors" window.
export async function toggleProjectInvitationAction(
  enabled: boolean,
  batchId?: string
): Promise<{
  success: boolean;
  state?: ProjectInvitationState;
  error?: string;
}> {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string; name?: string | null } | undefined;
  if (!user?.id || user.role !== 'ADMIN') {
    return {
      success: false,
      error: 'Unauthorized: Only Project Committee Admins can invite projects from supervisors.',
    };
  }

  try {
    const updatedAt = new Date().toISOString();
    const updatedByName = user.name || 'Admin';
    const cleanBatchInput = (batchId ?? '').trim();

    if (enabled && !cleanBatchInput) {
      return {
        success: false,
        error: 'Batch / Session number is required when inviting project proposals (e.g. 2026-2028).',
      };
    }

    if (enabled && (cleanBatchInput.length < 3 || cleanBatchInput.length > 32)) {
      return {
        success: false,
        error: 'Batch / Session number must be between 3 and 32 characters (e.g. 2026-2028).',
      };
    }

    const previousState = await readProjectInvitationState();
    const savedBatchId = enabled ? cleanBatchInput : previousState.batchId;

    if (enabled && savedBatchId) {
      await prisma.batch.upsert({
        where: { id: savedBatchId },
        create: { id: savedBatchId, active: true },
        update: { active: true },
      });
    }

    await prisma.setting.upsert({
      where: { key: PROJECT_INVITATION_SETTING_KEY },
      update: {
        value: {
          enabled,
          batchId: savedBatchId,
          updatedAt,
          updatedById: user.id,
          updatedByName,
        },
      },
      create: {
        key: PROJECT_INVITATION_SETTING_KEY,
        value: {
          enabled,
          batchId: savedBatchId,
          updatedAt,
          updatedById: user.id,
          updatedByName,
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: enabled ? 'OPEN_SUPERVISOR_PROJECT_INVITATION' : 'CLOSE_SUPERVISOR_PROJECT_INVITATION',
        entity: 'Setting',
        entityId: PROJECT_INVITATION_SETTING_KEY,
        payload: { enabled, batchId: savedBatchId },
      },
    });

    revalidatePath('/admin/allocation');
    revalidatePath('/admin/confirmed');
    revalidatePath('/admin/sem7-panel');
    revalidatePath('/faculty/topics');
    revalidatePath('/faculty/topics/new');
    revalidatePath('/faculty/my-topics');

    return {
      success: true,
      state: { enabled, batchId: savedBatchId, updatedAt, updatedByName },
    };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}
