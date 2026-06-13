import { inngest } from '../client';
import { db } from '@/lib/db/client';
import { jobs, jobSources } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { createHash } from 'crypto';
import { embedText } from '@/lib/ai/client';
import { githubListAdapter, greenhouseAdapter, type JobAdapter } from '@/lib/ingestion/adapters';

const ADAPTERS: Record<string, JobAdapter> = {
  github_list: githubListAdapter,
  greenhouse: greenhouseAdapter,
};

export const ingestJobs = inngest.createFunction(
  { id: 'ingest-jobs', retries: 3 },
  { cron: 'TZ=America/Toronto 0 */2 * * *' }, // every 2 hours
  async ({ step }) => {
    const sources = await step.run('load-active-sources', async () =>
      db.select().from(jobSources).where(eq(jobSources.isActive, true))
    );

    const results = await Promise.allSettled(
      sources.map(source =>
        step.run(`ingest-${source.id}`, async () => {
          const adapter = ADAPTERS[source.type];
          if (!adapter) throw new Error(`No adapter for type: ${source.type}`);

          const fetched = await adapter.fetch(source.config as Record<string, unknown>);
          let upserted = 0, skipped = 0;

          for (const j of fetched) {
            const postingHash = createHash('sha256')
              .update(`${j.company}|${j.title}|${j.location ?? ''}|${j.applyUrl}`)
              .digest('hex');

            const existing = await db.select({ id: jobs.id })
              .from(jobs)
              .where(eq(jobs.postingHash, postingHash))
              .limit(1);

            if (existing[0]) {
              // Refresh metadata; skip re-embedding if description unchanged
              await db.update(jobs)
                .set({
                  isActive: true,
                  updatedAtSrc: j.postedAt,
                  closesAt: j.closesAt,
                  applyUrl: j.applyUrl,
                })
                .where(eq(jobs.id, existing[0].id));
              skipped++;
              continue;
            }

            // Embed new job
            const embedInput = `${j.title} at ${j.company}. ${j.description}`;
            const embedding = await embedText(embedInput);

            await db.insert(jobs).values({
              sourceId: source.id,
              externalId: j.externalId,
              postingHash,
              company: j.company,
              title: j.title,
              location: j.location,
              remoteType: j.remoteType,
              employmentType: j.employmentType,
              term: j.term,
              salaryMin: j.salaryMin,
              salaryMax: j.salaryMax,
              currency: j.currency,
              sponsorship: j.sponsorship,
              description: j.description,
              requirements: j.requirements,
              applyUrl: j.applyUrl,
              postedAt: j.postedAt,
              updatedAtSrc: j.postedAt,
              closesAt: j.closesAt,
              embedding,
            });
            upserted++;
          }

          await db.update(jobSources)
            .set({ lastRunAt: new Date(), lastRunOk: true })
            .where(eq(jobSources.id, source.id));

          return { source: source.name, upserted, skipped, total: fetched.length };
        })
      )
    );

    return {
      summary: results.map((r, i) =>
        r.status === 'fulfilled' ? r.value : { source: sources[i].name, error: String(r.reason) }
      ),
    };
  },
);

export const scoreNewJobsForUser = inngest.createFunction(
  { id: 'score-new-jobs-for-user', retries: 2, concurrency: { limit: 10 } },
  { event: 'user/scoring.requested' },
  async ({ event, step }) => {
    const { userId, resumeVersionId } = event.data as {
      userId: string; resumeVersionId: string;
    };

    const { candidateJobsForUser, getOrComputeMatchAnalysis } =
      await import('@/lib/matching/service');

    const candidates = await step.run('find-candidates', () =>
      candidateJobsForUser({ userId, resumeVersionId, limit: 50 })
    );

    // Only deep-score candidates above similarity threshold (cost control)
    const worthScoring = candidates.filter(c => c.similarity > 0.55).slice(0, 25);

    for (const job of worthScoring) {
      await step.run(`score-${job.id}`, () =>
        getOrComputeMatchAnalysis({
          userId,
          resumeVersionId,
          jobId: job.id,
        })
      );
    }

    return { scored: worthScoring.length };
  },
);
