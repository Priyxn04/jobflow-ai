'use server';

import { auth } from '@clerk/nextjs/server';
import { db } from '@/lib/db/client';
import { users } from '@/lib/db/schema';
import { extensionTokens } from '@/lib/db/schema-extensions';
import { eq, and, isNull } from 'drizzle-orm';
import { randomBytes, createHash } from 'crypto';
import { revalidatePath } from 'next/cache';

async function requireUser() {
  const { userId: clerkId } = await auth();
  if (!clerkId) throw new Error('Unauthorized');
  const user = await db.query.users.findFirst({ where: eq(users.clerkId, clerkId) });
  if (!user) throw new Error('User not found');
  return user;
}

/**
 * Create a new extension token. Returns the RAW token once — it's never stored in plaintext.
 * The user copies it into the extension, which sends it as a Bearer token.
 */
export async function createExtensionToken(label?: string) {
  const user = await requireUser();

  const raw = `jft_${randomBytes(32).toString('base64url')}`;
  const tokenHash = createHash('sha256').update(raw).digest('hex');

  await db.insert(extensionTokens).values({
    userId: user.id,
    tokenHash,
    label: label || 'Browser extension',
  });

  revalidatePath('/app/settings');
  return { token: raw };
}

export async function listExtensionTokens() {
  const user = await requireUser();
  return db.select({
    id: extensionTokens.id,
    label: extensionTokens.label,
    lastUsedAt: extensionTokens.lastUsedAt,
    revokedAt: extensionTokens.revokedAt,
    createdAt: extensionTokens.createdAt,
  })
    .from(extensionTokens)
    .where(and(
      eq(extensionTokens.userId, user.id),
      isNull(extensionTokens.revokedAt),
    ));
}

export async function revokeExtensionToken(tokenId: string) {
  const user = await requireUser();
  await db.update(extensionTokens)
    .set({ revokedAt: new Date() })
    .where(and(
      eq(extensionTokens.id, tokenId),
      eq(extensionTokens.userId, user.id),
    ));
  revalidatePath('/app/settings');
}
