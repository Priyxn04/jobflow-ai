'use server';

import { auth } from '@clerk/nextjs/server';
import { db } from '@/lib/db/client';
import { applications, applicationEvents, users, reminders } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import type { Status } from '@/components/tracker/KanbanBoard';

export async function updateApplicationStatus(applicationId: string, newStatus: Status) {
  const { userId: clerkId } = await auth();
  if (!clerkId) throw new Error('Unauthorized');

  const user = await db.query.users.findFirst({ where: eq(users.clerkId, clerkId) });
  if (!user) throw new Error('No user');

  const [app] = await db.select().from(applications)
    .where(and(eq(applications.id, applicationId), eq(applications.userId, user.id)))
    .limit(1);
  if (!app) throw new Error('Application not found');

  if (app.status === newStatus) return;

  const now = new Date();
  const updates: Partial<typeof applications.$inferInsert> = {
    status: newStatus,
    statusUpdatedAt: now,
  };
  if (newStatus === 'applied' && !app.appliedAt) updates.appliedAt = now;

  await db.update(applications).set(updates).where(eq(applications.id, applicationId));

  await db.insert(applicationEvents).values({
    applicationId,
    fromStatus: app.status,
    toStatus: newStatus,
  });

  // Auto-create follow-up reminder when an application moves to "applied"
  if (newStatus === 'applied' && !app.appliedAt) {
    const day7 = new Date(now);
    day7.setDate(day7.getDate() + 7);
    await db.insert(reminders).values({
      userId: user.id,
      applicationId,
      kind: 'follow_up',
      dueAt: day7,
      message: 'Day 7 post-apply — consider a polite nudge to the recruiter.',
    });
  }

  revalidatePath('/app/tracker');
  revalidatePath('/app');
}

export async function saveJob(jobId: string) {
  const { userId: clerkId } = await auth();
  if (!clerkId) throw new Error('Unauthorized');

  const user = await db.query.users.findFirst({ where: eq(users.clerkId, clerkId) });
  if (!user) throw new Error('No user');

  await db.insert(applications).values({
    userId: user.id,
    jobId,
    status: 'saved',
  }).onConflictDoNothing();

  revalidatePath('/app/tracker');
  revalidatePath(`/app/jobs/${jobId}`);
}
