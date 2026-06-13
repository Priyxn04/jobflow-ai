import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db/client';
import { users, applications, resumeVersions, resumes, jobs } from '@/lib/db/schema';
import { eq, sql, desc } from 'drizzle-orm';
import { AnalyticsClient } from './AnalyticsClient';

export const dynamic = 'force-dynamic';

export default async function AnalyticsPage() {
  const { userId: clerkId } = await auth();
  if (!clerkId) redirect('/sign-in');

  const user = await db.query.users.findFirst({ where: eq(users.clerkId, clerkId) });
  if (!user) redirect('/onboard');

  const funnelRows = await db.select({
    status: applications.status,
    count: sql<number>`count(*)::int`,
  })
    .from(applications)
    .where(eq(applications.userId, user.id))
    .groupBy(applications.status);

  const funnel = Object.fromEntries(funnelRows.map(f => [f.status, f.count]));
  const applied = (funnel.applied ?? 0) + (funnel.oa ?? 0) + (funnel.phone_screen ?? 0)
    + (funnel.technical ?? 0) + (funnel.final ?? 0) + (funnel.offer ?? 0) + (funnel.rejected ?? 0) + (funnel.ghosted ?? 0);
  const responded = applied - (funnel.applied ?? 0) - (funnel.ghosted ?? 0);
  const interviewed = (funnel.phone_screen ?? 0) + (funnel.technical ?? 0) + (funnel.final ?? 0) + (funnel.offer ?? 0);
  const offers = funnel.offer ?? 0;

  const weeklyRows = await db.execute<{ week_start: string; count: number }>(sql`
    SELECT
      date_trunc('week', applied_at)::date::text as week_start,
      count(*)::int as count
    FROM applications
    WHERE user_id = ${user.id}
      AND applied_at IS NOT NULL
      AND applied_at >= now() - interval '12 weeks'
    GROUP BY 1
    ORDER BY 1
  `);
  const weeklyApps = (weeklyRows as unknown as { rows: { week_start: string; count: number }[] }).rows
    ?? (weeklyRows as unknown as { week_start: string; count: number }[]);

  const variantRows = await db.select({
    versionId: resumeVersions.id,
    versionLabel: resumeVersions.versionLabel,
    resumeName: resumes.name,
    applied: sql<number>`count(*) filter (where ${applications.status} <> 'saved' and ${applications.status} <> 'considering' and ${applications.status} <> 'tailoring' and ${applications.status} <> 'ready')::int`,
    responded: sql<number>`count(*) filter (where ${applications.status} in ('oa','phone_screen','technical','final','offer','rejected'))::int`,
    interviewed: sql<number>`count(*) filter (where ${applications.status} in ('phone_screen','technical','final','offer'))::int`,
  })
    .from(applications)
    .innerJoin(resumeVersions, eq(applications.resumeVersionId, resumeVersions.id))
    .innerJoin(resumes, eq(resumeVersions.resumeId, resumes.id))
    .where(eq(applications.userId, user.id))
    .groupBy(resumeVersions.id, resumeVersions.versionLabel, resumes.name)
    .orderBy(desc(sql`count(*)`))
    .limit(10);

  const companyRows = await db.select({
    company: jobs.company,
    count: sql<number>`count(*)::int`,
    furthest: sql<string>`max(case
      when ${applications.status} = 'offer' then '8_offer'
      when ${applications.status} = 'final' then '7_final'
      when ${applications.status} = 'technical' then '6_technical'
      when ${applications.status} = 'phone_screen' then '5_phone'
      when ${applications.status} = 'oa' then '4_oa'
      when ${applications.status} = 'applied' then '3_applied'
      else '2_other'
    end)`,
  })
    .from(applications)
    .innerJoin(jobs, eq(applications.jobId, jobs.id))
    .where(eq(applications.userId, user.id))
    .groupBy(jobs.company)
    .orderBy(desc(sql`count(*)`))
    .limit(10);

  return (
    <AnalyticsClient
      funnel={{
        saved: (funnel.saved ?? 0) + (funnel.considering ?? 0) + (funnel.tailoring ?? 0) + (funnel.ready ?? 0),
        applied, responded, interviewed, offers,
      }}
      weeklyApps={weeklyApps.map((r: any) => ({
        week: new Date(r.week_start).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        count: Number(r.count),
      }))}
      variantPerformance={variantRows.map(v => ({
        id: v.versionId,
        label: `${v.resumeName}${v.versionLabel ? ` · ${v.versionLabel}` : ''}`,
        applied: v.applied,
        responseRate: v.applied > 0 ? Math.round((v.responded / v.applied) * 100) : 0,
        interviewRate: v.applied > 0 ? Math.round((v.interviewed / v.applied) * 100) : 0,
      }))}
      topCompanies={companyRows.map(c => ({
        company: c.company,
        count: c.count,
        stage: c.furthest?.split('_')[1] ?? 'other',
      }))}
    />
  );
}
