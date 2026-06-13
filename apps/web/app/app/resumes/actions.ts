'use server';

import { auth } from '@clerk/nextjs/server';
import { db } from '@/lib/db/client';
import { users, resumes, resumeVersions } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { deleteFromR2 } from '@/lib/storage/r2';

async function requireUser() {
  const { userId: clerkId } = await auth();
  if (!clerkId) throw new Error('Unauthorized');
  const user = await db.query.users.findFirst({ where: eq(users.clerkId, clerkId) });
  if (!user) throw new Error('User not found');
  return user;
}

export async function setDefaultResumeAction(resumeId: string) {
  const user = await requireUser();

  const target = await db.query.resumes.findFirst({
    where: and(eq(resumes.id, resumeId), eq(resumes.userId, user.id)),
  });
  if (!target) throw new Error('Forbidden');

  await db.transaction(async (tx) => {
    await tx.update(resumes).set({ isDefault: false }).where(eq(resumes.userId, user.id));
    await tx.update(resumes).set({ isDefault: true }).where(eq(resumes.id, resumeId));
  });

  revalidatePath('/app/resumes');
  revalidatePath('/app');
}

export async function deleteResumeVersionAction(versionId: string) {
  const user = await requireUser();

  const [version] = await db.select({
    id: resumeVersions.id,
    fileKey: resumeVersions.fileKey,
    ownerId: resumes.userId,
  })
    .from(resumeVersions)
    .innerJoin(resumes, eq(resumeVersions.resumeId, resumes.id))
    .where(eq(resumeVersions.id, versionId))
    .limit(1);

  if (!version || version.ownerId !== user.id) throw new Error('Forbidden');

  if (version.fileKey) {
    await deleteFromR2(version.fileKey).catch(() => {});
  }
  await db.delete(resumeVersions).where(eq(resumeVersions.id, versionId));

  revalidatePath('/app/resumes');
}
