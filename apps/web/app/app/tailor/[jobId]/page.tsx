import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { auth } from '@clerk/nextjs/server';
import { db } from '@/lib/db/client';
import { jobs, resumeVersions, matchAnalyses, users } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MatchRing } from '@/components/jobs/MatchRing';
import { TailorClient } from './TailorClient';
import { ArrowLeft, FileText } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function TailorPage({
  params, searchParams,
}: {
  params: Promise<{ jobId: string }>;
  searchParams: Promise<{ resume?: string }>;
}) {
  const { jobId } = await params;
  const { resume: resumeVersionIdParam } = await searchParams;
  const { userId: clerkId } = await auth();
  if (!clerkId) redirect('/sign-in');

  const user = await db.query.users.findFirst({ where: eq(users.clerkId, clerkId) });
  if (!user) redirect('/onboard');

  const [job] = await db.select().from(jobs).where(eq(jobs.id, jobId)).limit(1);
  if (!job) return notFound();

  // Pick the specified resume version, or fall back to the user's default
  let versionId = resumeVersionIdParam;
  if (!versionId) {
    const defaultVersion = await db.query.resumeVersions.findFirst({
      where: (v, { eq }) => eq(v.resumeId, sql``),
      orderBy: (v, { desc }) => desc(v.createdAt),
    });
    if (!defaultVersion) redirect('/app/resumes');
    versionId = defaultVersion.id;
  }

  const [version] = await db.select().from(resumeVersions)
    .where(eq(resumeVersions.id, versionId!)).limit(1);
  if (!version) return notFound();

  const [match] = await db.select().from(matchAnalyses)
    .where(and(
      eq(matchAnalyses.resumeVersionId, version.id),
      eq(matchAnalyses.jobId, job.id),
    )).limit(1);

  const existingRewrites = match?.bulletRewrites as
    | { rewrites: Array<{ originalIndex: number; original: string; improved: string | null; unchanged: boolean; reason: string; confidence: 'high' | 'medium' | 'low'; fabricationRisk: boolean }> }
    | null;

  return (
    <div className="mx-auto max-w-6xl px-6 py-6">
      {/* Breadcrumb + context */}
      <div className="mb-6">
        <Link
          href={`/app/jobs/${job.id}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to job
        </Link>
        <div className="mt-3 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Tailor resume</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Rewriting for <span className="font-medium text-foreground">{job.title}</span> at{' '}
              <span className="font-medium text-foreground">{job.company}</span>
            </p>
            <div className="mt-2 flex items-center gap-2">
              <Badge variant="secondary" className="gap-1">
                <FileText className="h-3 w-3" />
                {version.versionLabel}
              </Badge>
            </div>
          </div>
          {match && <MatchRing score={match.score} size="lg" />}
        </div>
      </div>

      <TailorClient
        jobId={job.id}
        resumeVersionId={version.id}
        initialRewrites={existingRewrites?.rewrites ?? null}
      />
    </div>
  );
}

// Small shim for the sql import above — in practice this file imports from 'drizzle-orm'
import { sql } from 'drizzle-orm';
