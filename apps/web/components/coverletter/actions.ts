'use server';

import { auth } from '@clerk/nextjs/server';
import { db } from '@/lib/db/client';
import { users, resumes, resumeVersions } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { generateCoverLetterVariants, saveCoverLetter } from '@/lib/coverletter/service';
import { revalidatePath } from 'next/cache';

async function requireUser() {
  const { userId: clerkId } = await auth();
  if (!clerkId) throw new Error('Unauthorized');
  const user = await db.query.users.findFirst({ where: eq(users.clerkId, clerkId) });
  if (!user) throw new Error('User not found');
  return user;
}

export async function generateCoverLetterAction(params: {
  jobId: string;
  resumeVersionId: string;
  userNotes: string | null;
}) {
  const user = await requireUser();

  // Ownership check on resume version
  const [owned] = await db.select({ userId: resumes.userId })
    .from(resumeVersions)
    .innerJoin(resumes, eq(resumeVersions.resumeId, resumes.id))
    .where(eq(resumeVersions.id, params.resumeVersionId))
    .limit(1);
  if (!owned || owned.userId !== user.id) throw new Error('Forbidden');

  return generateCoverLetterVariants({
    userId: user.id,
    resumeVersionId: params.resumeVersionId,
    jobId: params.jobId,
    userNotes: params.userNotes,
  });
}

export async function saveCoverLetterAction(params: {
  jobId: string;
  title: string;
  body: string;
}) {
  const user = await requireUser();
  const saved = await saveCoverLetter({
    userId: user.id,
    jobId: params.jobId,
    title: params.title,
    body: params.body,
  });
  revalidatePath(`/app/jobs/${params.jobId}`);
  return saved;
}
