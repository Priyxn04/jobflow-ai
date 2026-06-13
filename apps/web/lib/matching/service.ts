import { db } from '@/lib/db/client';
import { jobs, resumeVersions, matchAnalyses, users, preferences } from '@/lib/db/schema';
import { eq, and, sql, desc } from 'drizzle-orm';
import { generateStructured, embedText, cosine } from '@/lib/ai/client';
import { matchAnalysisSchema } from '@/lib/ai/schemas';
import { MATCH_JOB_SYSTEM, buildMatchJobUser } from '@/lib/ai/prompts';
import type { ParsedResume } from '@/lib/ai/schemas';

interface ScoreJobParams {
  userId: string;
  resumeVersionId: string;
  jobId: string;
  forceRefresh?: boolean;
}

/**
 * Get or compute a match analysis between one resume version and one job.
 * Cache-first; recomputes if forceRefresh or cache miss.
 */
export async function getOrComputeMatchAnalysis(params: ScoreJobParams) {
  if (!params.forceRefresh) {
    const cached = await db
      .select()
      .from(matchAnalyses)
      .where(and(
        eq(matchAnalyses.resumeVersionId, params.resumeVersionId),
        eq(matchAnalyses.jobId, params.jobId),
      ))
      .limit(1);
    if (cached[0]) return cached[0];
  }

  const [resume] = await db.select().from(resumeVersions)
    .where(eq(resumeVersions.id, params.resumeVersionId)).limit(1);
  const [job] = await db.select().from(jobs)
    .where(eq(jobs.id, params.jobId)).limit(1);
  const [user] = await db.select().from(users)
    .where(eq(users.id, params.userId)).limit(1);

  if (!resume || !job || !user) throw new Error('Missing inputs');
  if (!resume.parsedJson) throw new Error('Resume not yet parsed');

  const analysis = await generateStructured({
    model: 'quality',
    schema: matchAnalysisSchema,
    system: MATCH_JOB_SYSTEM,
    prompt: buildMatchJobUser({
      parsedResume: resume.parsedJson,
      job: {
        company: job.company,
        title: job.title,
        description: job.description ?? '',
        requirements: job.requirements,
        employmentType: job.employmentType,
        term: job.term,
      },
      candidateContext: {
        graduationDate: user.graduationDate,
        workAuth: user.workAuth,
        needsSponsorship: user.needsSponsorship ?? false,
      },
    }),
    userId: params.userId,
    operation: 'match_job',
  });

  const [upserted] = await db.insert(matchAnalyses).values({
    resumeVersionId: params.resumeVersionId,
    jobId: params.jobId,
    score: analysis.score,
    reasoning: analysis.summary,
    keywordGaps: analysis.keywordGaps,
    bulletRewrites: null,
  }).onConflictDoUpdate({
    target: [matchAnalyses.resumeVersionId, matchAnalyses.jobId],
    set: {
      score: analysis.score,
      reasoning: analysis.summary,
      keywordGaps: analysis.keywordGaps,
      computedAt: new Date(),
    },
  }).returning();

  return { ...upserted, fullAnalysis: analysis };
}

/**
 * Candidate filtering — find jobs worth deep-scoring for this user.
 * Returns top N jobs by embedding similarity, pre-filtered by hard preferences.
 */
export async function candidateJobsForUser(params: {
  userId: string;
  resumeVersionId: string;
  limit?: number;
}) {
  const [resume] = await db.select().from(resumeVersions)
    .where(eq(resumeVersions.id, params.resumeVersionId)).limit(1);
  if (!resume?.embedding) throw new Error('Resume embedding missing');

  const [prefs] = await db.select().from(preferences)
    .where(eq(preferences.userId, params.userId)).limit(1);

  // Hard filters applied at SQL layer; soft ranking via cosine
  const similarityExpr = sql<number>`1 - (${jobs.embedding} <=> ${JSON.stringify(resume.embedding)}::vector)`;

  const results = await db.select({
    id: jobs.id,
    company: jobs.company,
    title: jobs.title,
    location: jobs.location,
    remoteType: jobs.remoteType,
    employmentType: jobs.employmentType,
    term: jobs.term,
    postedAt: jobs.postedAt,
    closesAt: jobs.closesAt,
    similarity: similarityExpr,
  }).from(jobs)
    .where(and(
      eq(jobs.isActive, true),
      prefs?.targetTerms?.length
        ? sql`${jobs.term} = ANY(${prefs.targetTerms})`
        : undefined,
      prefs?.blockedCompanies?.length
        ? sql`${jobs.company} <> ALL(${prefs.blockedCompanies})`
        : undefined,
    ))
    .orderBy(desc(similarityExpr))
    .limit(params.limit ?? 200);

  return results;
}

/**
 * Personalized ranking — combines match score with freshness, urgency, preferences.
 * Returns jobs ordered for the user's "Act Today" / Job Finder feed.
 */
export function personalizedRank(job: {
  matchScore: number;
  postedAt: Date | null;
  closesAt: Date | null;
  company: string;
  preferredCompanies?: string[];
}): number {
  const now = Date.now();
  const dayMs = 86_400_000;

  // Freshness: 1.0 at 0 days, decays to ~0 at 30 days
  const ageDays = job.postedAt ? (now - job.postedAt.getTime()) / dayMs : 30;
  const freshness = Math.max(0, 1 - ageDays / 30);

  // Urgency: higher when closing soon
  let urgency = 0;
  if (job.closesAt) {
    const daysLeft = (job.closesAt.getTime() - now) / dayMs;
    urgency = daysLeft < 0 ? 0 : Math.max(0, 1 - daysLeft / 14);
  }

  const companyBoost = job.preferredCompanies?.includes(job.company) ? 1 : 0;

  return (
    0.50 * (job.matchScore / 100) +
    0.20 * freshness +
    0.15 * urgency +
    0.15 * companyBoost
  );
}
