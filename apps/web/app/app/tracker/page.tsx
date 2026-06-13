import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db/client';
import { applications, jobs, users } from '@/lib/db/schema';
import { eq, desc } from 'drizzle-orm';
import { KanbanBoard, type TrackerApp } from '@/components/tracker/KanbanBoard';

export const dynamic = 'force-dynamic';

export default async function TrackerPage() {
  const { userId: clerkId } = await auth();
  if (!clerkId) redirect('/sign-in');

  const user = await db.query.users.findFirst({
    where: eq(users.clerkId, clerkId),
  });
  if (!user) redirect('/onboard');

  const rows = await db.select({
    id: applications.id,
    status: applications.status,
    matchScore: applications.matchScore,
    notes: applications.notes,
    statusUpdatedAt: applications.statusUpdatedAt,
    appliedAt: applications.appliedAt,
    job: {
      id: jobs.id,
      company: jobs.company,
      title: jobs.title,
      location: jobs.location,
      term: jobs.term,
      applyUrl: jobs.applyUrl,
    },
  })
    .from(applications)
    .innerJoin(jobs, eq(applications.jobId, jobs.id))
    .where(eq(applications.userId, user.id))
    .orderBy(desc(applications.statusUpdatedAt));

  const typed = rows as unknown as TrackerApp[];

  return (
    <div className="px-6 py-6">
      <header className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Tracker</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {typed.length} active {typed.length === 1 ? 'application' : 'applications'}
            {' · '}drag between columns to update status
          </p>
        </div>
      </header>
      <KanbanBoard applications={typed} />
    </div>
  );
}
