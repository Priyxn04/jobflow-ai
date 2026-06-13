import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { auth } from '@clerk/nextjs/server';
import { db } from '@/lib/db/client';
import { jobs, resumes, resumeVersions, applications, preferences } from '@/lib/db/schema';
import { eq, and, desc } from 'drizzle-orm';
import { getOrComputeMatchAnalysis } from '@/lib/matching/service';
import { MatchRing } from '@/components/jobs/MatchRing';
import { FreshnessBadge } from '@/components/shared/FreshnessBadge';
import { KeywordGapTable } from '@/components/jobs/KeywordGapTable';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { SaveJobButton } from '@/components/jobs/SaveJobButton';
import { TailorResumeButton } from '@/components/jobs/TailorResumeButton';
import { MapPin, Building2, Calendar, DollarSign, ExternalLink, Sparkles } from 'lucide-react';

export default async function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { userId: clerkId } = await auth();
  if (!clerkId) return notFound();

  const [job] = await db.select().from(jobs).where(eq(jobs.id, id)).limit(1);
  if (!job) return notFound();

  const user = await db.query.users.findFirst({
    where: (u, { eq }) => eq(u.clerkId, clerkId),
  });
  if (!user) return notFound();

  // Get user's active resume version
  const [defaultResume] = await db.select()
    .from(resumes)
    .where(and(eq(resumes.userId, user.id), eq(resumes.isDefault, true)))
    .limit(1);

  const [activeVersion] = defaultResume
    ? await db.select().from(resumeVersions)
        .where(eq(resumeVersions.resumeId, defaultResume.id))
        .orderBy(desc(resumeVersions.createdAt))
        .limit(1)
    : [];

  const existingApp = await db.select()
    .from(applications)
    .where(and(eq(applications.userId, user.id), eq(applications.jobId, job.id)))
    .limit(1);

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      {/* Header */}
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Building2 className="h-4 w-4" />
            <span className="font-medium text-foreground">{job.company}</span>
            {job.postedAt && <FreshnessBadge postedAt={job.postedAt} />}
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">{job.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            {job.location && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4" /> {job.location}
              </span>
            )}
            {job.term && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4" /> {job.term}
              </span>
            )}
            {(job.salaryMin || job.salaryMax) && (
              <span className="inline-flex items-center gap-1.5">
                <DollarSign className="h-4 w-4" />
                {job.salaryMin && job.salaryMax
                  ? `$${job.salaryMin.toLocaleString()}–$${job.salaryMax.toLocaleString()}`
                  : `$${(job.salaryMin ?? job.salaryMax)!.toLocaleString()}+`}
              </span>
            )}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {job.employmentType && <Badge variant="secondary">{job.employmentType}</Badge>}
            {job.remoteType && <Badge variant="outline">{job.remoteType}</Badge>}
            {job.sponsorship === 'offered' && (
              <Badge className="bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20">
                Sponsorship offered
              </Badge>
            )}
            {job.sponsorship === 'not_offered' && (
              <Badge variant="destructive" className="bg-rose-500/10 text-rose-600">
                No sponsorship
              </Badge>
            )}
          </div>
        </div>

        {activeVersion && (
          <Suspense fallback={<MatchRing score={null} size="lg" />}>
            <MatchScoreBlock
              userId={user.id}
              resumeVersionId={activeVersion.id}
              jobId={job.id}
            />
          </Suspense>
        )}
      </div>

      {/* Sticky action bar */}
      <div className="sticky top-0 z-10 mt-6 -mx-6 border-b bg-background/80 px-6 py-3 backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <SaveJobButton jobId={job.id} existingStatus={existingApp[0]?.status} />
          <div className="flex items-center gap-2">
            {activeVersion && (
              <TailorResumeButton jobId={job.id} resumeVersionId={activeVersion.id} />
            )}
            <Button asChild>
              <a href={job.applyUrl} target="_blank" rel="noopener noreferrer">
                Apply on company site <ExternalLink className="ml-1.5 h-4 w-4" />
              </a>
            </Button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="mt-6">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="match">
            <Sparkles className="mr-1.5 h-3.5 w-3.5" />
            Match Analysis
          </TabsTrigger>
          <TabsTrigger value="tailor">Tailor Resume</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <article className="prose prose-neutral max-w-none dark:prose-invert">
            <h3>Description</h3>
            <div className="whitespace-pre-line text-foreground">{job.description}</div>
            {job.requirements && (
              <>
                <Separator className="my-6" />
                <h3>Requirements</h3>
                <div className="whitespace-pre-line text-foreground">{job.requirements}</div>
              </>
            )}
          </article>
        </TabsContent>

        <TabsContent value="match" className="mt-4">
          {activeVersion ? (
            <Suspense fallback={<div className="text-muted-foreground">Computing match…</div>}>
              <MatchAnalysisPanel
                userId={user.id}
                resumeVersionId={activeVersion.id}
                jobId={job.id}
              />
            </Suspense>
          ) : (
            <div className="rounded-lg border border-dashed p-8 text-center">
              <p className="text-muted-foreground">
                Upload a resume to see match analysis.
              </p>
              <Button asChild className="mt-3">
                <a href="/app/resumes">Upload resume</a>
              </Button>
            </div>
          )}
        </TabsContent>

        <TabsContent value="tailor" className="mt-4">
          <div className="rounded-lg border p-6">
            <h3 className="font-semibold">Tailor your resume for this role</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Generate a role-specific version with bullet rewrites and keyword coverage.
              We never invent experience — only strengthen what you already have.
            </p>
            {activeVersion && (
              <div className="mt-4">
                <TailorResumeButton
                  jobId={job.id}
                  resumeVersionId={activeVersion.id}
                  size="lg"
                />
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

async function MatchScoreBlock({ userId, resumeVersionId, jobId }: {
  userId: string; resumeVersionId: string; jobId: string;
}) {
  const analysis = await getOrComputeMatchAnalysis({ userId, resumeVersionId, jobId });
  return (
    <div className="flex flex-col items-center gap-2">
      <MatchRing score={analysis.score} size="lg" />
      <span className="text-xs font-medium text-muted-foreground">Match score</span>
    </div>
  );
}

async function MatchAnalysisPanel({ userId, resumeVersionId, jobId }: {
  userId: string; resumeVersionId: string; jobId: string;
}) {
  const analysis = await getOrComputeMatchAnalysis({ userId, resumeVersionId, jobId });
  const gaps = analysis.keywordGaps as {
    present: string[]; missing: string[]; weak: string[];
  } | null;

  return (
    <div className="space-y-6">
      <div className="rounded-lg border bg-card p-5">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Why this is a {analysis.score >= 75 ? 'good match' : 'stretch'}
        </h3>
        <p className="mt-2 text-base leading-relaxed">{analysis.reasoning}</p>
      </div>
      {gaps && <KeywordGapTable gaps={gaps} />}
    </div>
  );
}
