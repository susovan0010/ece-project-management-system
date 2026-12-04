'use server';

import crypto from 'crypto';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';

const SHARE_SETTING_KEY = 'APPROVED_CATALOGUE_SHARE_LINK';

export interface CatalogueShareRecord {
  active: boolean;
  token: string;
  sortBy: 'TOPIC' | 'SUPERVISOR';
  createdAt: string;
  createdByName: string;
}

export async function getCatalogueShareStatusAction(): Promise<{
  active: boolean;
  token: string | null;
  sortBy: 'TOPIC' | 'SUPERVISOR';
  createdAt: string | null;
  createdByName: string | null;
  error?: string;
}> {
  const session = await auth();
  if (!session?.user?.id || (session.user as { role?: string }).role !== 'ADMIN') {
    return {
      active: false,
      token: null,
      sortBy: 'TOPIC',
      createdAt: null,
      createdByName: null,
      error: 'Unauthorized: Admin access required.',
    };
  }

  try {
    const setting = await prisma.setting.findUnique({
      where: { key: SHARE_SETTING_KEY },
    });
    const val = (setting?.value ?? null) as Partial<CatalogueShareRecord> | null;
    if (!val || !val.active || !val.token) {
      return {
        active: false,
        token: null,
        sortBy: 'TOPIC',
        createdAt: null,
        createdByName: null,
      };
    }
    return {
      active: true,
      token: val.token,
      sortBy: val.sortBy === 'SUPERVISOR' ? 'SUPERVISOR' : 'TOPIC',
      createdAt: val.createdAt ?? null,
      createdByName: val.createdByName ?? null,
    };
  } catch (err) {
    return {
      active: false,
      token: null,
      sortBy: 'TOPIC',
      createdAt: null,
      createdByName: null,
      error: (err as Error).message,
    };
  }
}

export async function generateCatalogueShareLinkAction(
  sortBy: 'TOPIC' | 'SUPERVISOR' = 'TOPIC'
): Promise<{
  success?: boolean;
  token?: string;
  urlPath?: string;
  sortBy?: 'TOPIC' | 'SUPERVISOR';
  error?: string;
}> {
  const session = await auth();
  if (!session?.user?.id || (session.user as { role?: string }).role !== 'ADMIN') {
    return { error: 'Unauthorized: Only Project Committee Admins can generate share links.' };
  }

  try {
    const token = crypto.randomBytes(32).toString('hex');
    const record: CatalogueShareRecord = {
      active: true,
      token,
      sortBy,
      createdAt: new Date().toISOString(),
      createdByName: session.user.name || 'Project Committee Admin',
    };

    await prisma.setting.upsert({
      where: { key: SHARE_SETTING_KEY },
      update: { value: record as any },
      create: { key: SHARE_SETTING_KEY, value: record as any },
    });

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'GENERATE_CATALOGUE_SHARE_LINK',
        entity: 'Setting',
        entityId: SHARE_SETTING_KEY,
        payload: { sortBy, createdAt: record.createdAt },
      },
    });

    revalidatePath('/admin/confirmed');
    revalidatePath('/catalogue');

    return {
      success: true,
      token,
      urlPath: `/catalogue/${token}`,
      sortBy,
    };
  } catch (err) {
    return { error: `Failed to generate share link: ${(err as Error).message}` };
  }
}

export async function revokeCatalogueShareLinkAction(): Promise<{
  success?: boolean;
  error?: string;
}> {
  const session = await auth();
  if (!session?.user?.id || (session.user as { role?: string }).role !== 'ADMIN') {
    return { error: 'Unauthorized: Only Project Committee Admins can revoke share links.' };
  }

  try {
    await prisma.setting.upsert({
      where: { key: SHARE_SETTING_KEY },
      update: {
        value: {
          active: false,
          token: '',
          sortBy: 'TOPIC',
          createdAt: new Date().toISOString(),
          createdByName: session.user.name || 'Project Committee Admin',
        } as any,
      },
      create: {
        key: SHARE_SETTING_KEY,
        value: {
          active: false,
          token: '',
          sortBy: 'TOPIC',
          createdAt: new Date().toISOString(),
          createdByName: session.user.name || 'Project Committee Admin',
        } as any,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'REVOKE_CATALOGUE_SHARE_LINK',
        entity: 'Setting',
        entityId: SHARE_SETTING_KEY,
        payload: { revokedAt: new Date().toISOString() },
      },
    });

    revalidatePath('/admin/confirmed');
    revalidatePath('/catalogue');
    return { success: true };
  } catch (err) {
    return { error: `Failed to revoke share link: ${(err as Error).message}` };
  }
}

/**
 * Server-side timing-safe validation for /catalogue/[token].
 */
export async function validateCatalogueShareToken(
  token: string
): Promise<{ valid: boolean; sortBy: 'TOPIC' | 'SUPERVISOR' }> {
  if (!token || token.length < 32) {
    return { valid: false, sortBy: 'TOPIC' };
  }

  try {
    const setting = await prisma.setting.findUnique({
      where: { key: SHARE_SETTING_KEY },
    });
    const val = (setting?.value ?? null) as Partial<CatalogueShareRecord> | null;
    if (!val || !val.active || !val.token) {
      return { valid: false, sortBy: 'TOPIC' };
    }

    const expectedBuf = Buffer.from(val.token, 'utf8');
    const actualBuf = Buffer.from(token, 'utf8');
    if (expectedBuf.length !== actualBuf.length) {
      return { valid: false, sortBy: 'TOPIC' };
    }

    const matches = crypto.timingSafeEqual(expectedBuf, actualBuf);
    return {
      valid: matches,
      sortBy: val.sortBy === 'SUPERVISOR' ? 'SUPERVISOR' : 'TOPIC',
    };
  } catch {
    return { valid: false, sortBy: 'TOPIC' };
  }
}
