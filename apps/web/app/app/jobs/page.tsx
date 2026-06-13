import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db/client';
import { users, jobs, resumes, resumeVersions, matchAnalyses, applications, preferences } from '@/lib/db/schema';
import { eq, and, desc, sql, inArray, gte, isNull, or } from 'drizzle-orm';
import { Suspense } from 'react';
import { JobFinderClient } from './JobFinderClient';
import { personalizedRank } from '@/lib/matching/service';

export const dynamic = 'force-dynamic';

interface SearchParams {
  term?: string;
  type?: string;      // intern | coop | newgrad | fulltime
  remote?: string;    // remote | hybrid | onsite
  minScore?: string;
  search?: string;
  sponsorship?: string; // offered | not_required
}

export default async function JobFinderPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { userId: clerkId } = await auth();
  if (!clerkId) redirect('/sign-in');

  const user = await db.query.users.findFirst({ where: eq(users.clerkId, clerkId) });
  if (!user) redirect('/onboard');

  const params = await searchParams;
  const prefs = await db.query.preferences.findFirst({
    where: eq(preferences.userId, user.id),
  });

  // Find active resume version for match scoring
  const [defaultResume] = await db.select().from(resumes)
    .where(and(eq(resumes.userId, user.id), eq(resumes.isDefault, true)))
    .limit(1);

  const [activeVersion] = defaultResume
    ? await db.select().from(resumeVersions)
        .where(eq(resumeVersions.resumeId, defaultResume.id))
        .orderBy(desc(resumeVersions.createdAt))
        .limit(1)
    : [];

  const minScore = params.minScore ? Number(params.minScore) : 0;

  // Fetch candidate jobs with their analysis (left join — jobs without analyses still appear)
  const rows = await db.select({
    id: jobs.id,
    company: jobs.company,
    title: jobs.title,
    location: jobs.location,
    remoteType: jobs.remoteType,
    employmentType: jobs.employmentType,
    term: jobs.term,
    salaryMin: jobs.salaryMin,
    salaryMax: jobs.salaryMax,
    sponsorship: jobs.sponsorship,
    description: jobs.description,
    postedAt: jobs.postedAt,
    closesAt: jobs.closesAt,
    applyUrl: jobs.applyUrl,
    matchScore: matchAnalyses.score,
    applicationStatus: applications.status,
  })
    .from(jobs)
    .leftJoin(matchAnalyses, activeVersion ? and(
      eq(matchAnalyses.jobId, jobs.id),
      eq(matchAnalyses.resumeVersionId, activeVersion.id),
    ) : sql`false`)
    .leftJoin(applications, and(
      eq(applications.jobId, jobs.id),
      eq(applications.userId, user.id),
    ))
    .where(and(
      eq(jobs.isActive, true),
      // Filters from URL params
      params.term ? eq(jobs.term, params.term) : undefined,
      params.type ? eq(jobs.employmentType, params.type as any) : undefined,
      params.remote ? eq(jobs.remoteType, params.remote) : undefined,
      params.search
        ? or(
            sql`${jobs.title} ILIKE ${'%' + params.search + '%'}`,
            sql`${jobs.company} ILIKE ${'%' + params.search + '%'}`,
          )
        : undefined,
      params.sponsorship === 'offered'
        ? eq(jobs.sponsorship, 'offered')
        : params.sponsorship === 'not_required'
          ? or(eq(jobs.sponsorship, 'offered'), eq(jobs.sponsorship, 'not_offered'))
          : undefined,
      // Blocked companies
      prefs?.blockedCompanies?.length
        ? sql`${jobs.company} <> ALL(${prefs.blockedCompanies})`
        : undefined,
    ))
    .orderBy(
      desc(matchAnalyses.score),
      desc(jobs.postedAt),
    )
    .limit(200);

  // Apply minScore client-side (since analyses may be null)
  const filtered = rows.filter(r => minScore === 0 || r.matchScore == null || r.matchScore >= minScore);
  // Personalized ranking
  const ranked = filtered.map(r => ({
    ...r,
    ranking: personalizedRank({
      matchScore: r.matchScore ?? 0,
      postedAt: r.postedAt,
      closesAt: r.closesAt,
      company: r.company,
      preferredCompanies: [],
    }),
  })).sort((a, b) => b.ranking - a.ranking);

  const availableTerms = await db.selectDistinct({ term: jobs.term })
    .from(jobs)
    .where(and(eq(jobs.isActive, true), sql`${jobs.term} IS NOT NULL`));

  return (
    <div className="mx-auto max-w-7xl px-6 py-6">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Job Finder</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {ranked.length.toLocaleString()} {ranked.length === 1 ? 'match' : 'matches'}
          {' · '}ranked by fit, freshness, and urgency
        </p>
      </header>

      <Suspense fallback={<div className="text-muted-foreground">Loading…</div>}>
        <JobFinderClient
          jobs={ranked}
          initialParams={params}
          availableTerms={availableTerms.map(t => t.term!).filter(Boolean)}
          hasResume={!!activeVersion}
        />
      </Suspense>
    </div>
  );
}
