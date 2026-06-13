import Link from 'next/link';
import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db/client';
import { users, applications, reminders, jobs } from '@/lib/db/schema';
import { eq, and, gte, desc, sql, inArray } from 'drizzle-orm';
import { MatchRing } from '@/components/jobs/MatchRing';
import { FreshnessBadge } from '@/components/shared/FreshnessBadge';
import { Button } from '@/components/ui/button';
import { ArrowRight, Bell, TrendingUp, Target } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const { userId: clerkId } = await auth();
  if (!clerkId) redirect('/sign-in');

  const user = await db.query.users.findFirst({ where: eq(users.clerkId, clerkId) });
  if (!user) redirect('/onboard');

  // Counts per status
  const statusCounts = await db.select({
    status: applications.status,
    count: sql<number>`count(*)::int`,
  })
    .from(applications)
    .where(eq(applications.userId, user.id))
    .groupBy(applications.status);

  const counts = Object.fromEntries(statusCounts.map(s => [s.status, s.count]));
  const totalApplied = (counts.applied ?? 0) + (counts.oa ?? 0) + (counts.phone_screen ?? 0) +
    (counts.technical ?? 0) + (counts.final ?? 0) + (counts.offer ?? 0) + (counts.rejected ?? 0);
  const interviews = (counts.phone_screen ?? 0) + (counts.technical ?? 0) + (counts.final ?? 0) + (counts.offer ?? 0);
  const responseRate = totalApplied > 0 ? Math.round(((totalApplied - (counts.applied ?? 0)) / totalApplied) * 100) : 0;

  // Apps sent this week
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const thisWeek = await db.select({ count: sql<number>`count(*)::int` })
    .from(applications)
    .where(and(
      eq(applications.userId, user.id),
      gte(applications.appliedAt, weekAgo),
    ));

  // Due reminders
  const dueReminders = await db.select()
    .from(reminders)
    .where(and(
      eq(reminders.userId, user.id),
      eq(reminders.done, false),
      sql`${reminders.dueAt} <= now() + interval '1 day'`,
    ))
    .orderBy(reminders.dueAt)
    .limit(5);

  // Top "Act Today" jobs: highest-scored saved + freshest unseen
  const actToday = await db.select({
    id: applications.id,
    matchScore: applications.matchScore,
    job: {
      id: jobs.id,
      company: jobs.company,
      title: jobs.title,
      location: jobs.location,
      postedAt: jobs.postedAt,
      term: jobs.term,
    },
  })
    .from(applications)
    .innerJoin(jobs, eq(applications.jobId, jobs.id))
    .where(and(
      eq(applications.userId, user.id),
      inArray(applications.status, ['saved', 'considering', 'tailoring', 'ready']),
    ))
    .orderBy(desc(applications.matchScore), desc(jobs.postedAt))
    .limit(5);

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <header className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">
          {greeting()}, {user.fullName?.split(' ')[0] ?? 'there'}
        </h1>
        <p className="mt-1 text-muted-foreground">
          Here's your pipeline at a glance.
        </p>
      </header>

      {/* Metric cards */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <MetricCard
          label="This week"
          value={thisWeek[0]?.count ?? 0}
          hint="applications sent"
          icon={<TrendingUp className="h-4 w-4" />}
        />
        <MetricCard
          label="Response rate"
          value={`${responseRate}%`}
          hint={`${totalApplied} applied total`}
          icon={<Target className="h-4 w-4" />}
        />
        <MetricCard
          label="In interview"
          value={interviews}
          hint="phone → final"
        />
        <MetricCard
          label="Offers"
          value={counts.offer ?? 0}
          hint={(counts.offer ?? 0) > 0 ? '🎉 congratulations' : 'one is all it takes'}
        />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        {/* Act Today */}
        <section className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Act Today</h2>
            <Link href="/app/jobs" className="text-sm text-muted-foreground hover:text-foreground">
              See all <ArrowRight className="inline h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="space-y-2">
            {actToday.length === 0 ? (
              <EmptyState
                title="No saved jobs yet"
                body="Head to the Job Finder to start filling your pipeline."
                cta={{ href: '/app/jobs', label: 'Find jobs' }}
              />
            ) : (
              actToday.map(({ id, matchScore, job }) => (
                <Link
                  key={id}
                  href={`/app/jobs/${job.id}`}
                  className="flex items-center gap-4 rounded-lg border bg-card p-4 transition-colors hover:bg-muted/40"
                >
                  <MatchRing score={matchScore} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      {job.company}
                      {job.postedAt && <FreshnessBadge postedAt={job.postedAt} />}
                    </div>
                    <div className="mt-0.5 truncate font-medium">{job.title}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {[job.location, job.term].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </Link>
              ))
            )}
          </div>
        </section>

        {/* Reminders sidebar */}
        <aside>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Reminders</h2>
            <Bell className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="space-y-2">
            {dueReminders.length === 0 ? (
              <p className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
                Nothing due. Nice pace.
              </p>
            ) : (
              dueReminders.map(r => (
                <div key={r.id} className="rounded-lg border bg-card p-3 text-sm">
                  <div className="font-medium">{r.kind?.replace(/_/g, ' ')}</div>
                  <div className="mt-0.5 text-muted-foreground">{r.message}</div>
                  <div className="mt-1.5 text-xs text-muted-foreground">
                    {new Date(r.dueAt).toLocaleDateString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function MetricCard({ label, value, hint, icon }: {
  label: string; value: string | number; hint?: string; icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
        {icon && <span className="text-muted-foreground">{icon}</span>}
      </div>
      <div className="mt-2 text-2xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

function EmptyState({ title, body, cta }: {
  title: string; body: string; cta: { href: string; label: string };
}) {
  return (
    <div className="rounded-lg border border-dashed p-8 text-center">
      <div className="font-medium">{title}</div>
      <p className="mt-1 text-sm text-muted-foreground">{body}</p>
      <Button asChild className="mt-4">
        <Link href={cta.href}>{cta.label}</Link>
      </Button>
    </div>
  );
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}
