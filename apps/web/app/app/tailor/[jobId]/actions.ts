'use server';

import { auth } from '@clerk/nextjs/server';
import { db } from '@/lib/db/client';
import { users, resumeVersions, resumes } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import {
  generateBulletRewrites,
  applyRewritesAndFork,
} from '@/lib/tailoring/service';

async function requireUser() {
  const { userId: clerkId } = await auth();
  if (!clerkId) throw new Error('Unauthorized');
  const user = await db.query.users.findFirst({ where: eq(users.clerkId, clerkId) });
  if (!user) throw new Error('User not found');
  return user;
}

async function assertOwnsResumeVersion(userId: string, resumeVersionId: string) {
  const [v] = await db.select({ userId: resumes.userId })
    .from(resumeVersions)
    .innerJoin(resumes, eq(resumeVersions.resumeId, resumes.id))
    .where(eq(resumeVersions.id, resumeVersionId))
    .limit(1);
  if (!v || v.userId !== userId) throw new Error('Forbidden');
}

export async function generateRewritesAction(params: {
  jobId: string;
  resumeVersionId: string;
}) {
  const user = await requireUser();
  await assertOwnsResumeVersion(user.id, params.resumeVersionId);

  const { rewrites } = await generateBulletRewrites({
    userId: user.id,
    resumeVersionId: params.resumeVersionId,
    jobId: params.jobId,
  });

  revalidatePath(`/app/tailor/${params.jobId}`);
  return { rewrites };
}

export async function applyRewritesAction(params: {
  jobId: string;
  sourceVersionId: string;
  acceptedIndices: number[];
  rewrites: Array<{
    originalIndex: number;
    improved: string | null;
    unchanged: boolean;
  }>;
}) {
  const user = await requireUser();
  await assertOwnsResumeVersion(user.id, params.sourceVersionId);

  const newVersion = await applyRewritesAndFork({
    userId: user.id,
    sourceVersionId: params.sourceVersionId,
    jobId: params.jobId,
    acceptedIndices: params.acceptedIndices,
    rewrites: params.rewrites,
  });

  revalidatePath('/app/resumes');
  revalidatePath(`/app/jobs/${params.jobId}`);
  return { newVersionId: newVersion.id };
}
