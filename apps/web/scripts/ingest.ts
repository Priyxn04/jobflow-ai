import 'dotenv/config';
import { db } from '../lib/db/client';
import { jobs, jobSources } from '../lib/db/schema';
import { eq } from 'drizzle-orm';
import { createHash } from 'crypto';
import { embedText } from '../lib/ai/client';
import { githubListAdapter, greenhouseAdapter, type JobAdapter } from '../lib/ingestion/adapters';

const ADAPTERS: Record<string, JobAdapter> = {
  github_list: githubListAdapter,
  greenhouse: greenhouseAdapter,
};

async function main() {
  const sources = await db.select().from(jobSources).where(eq(jobSources.isActive, true));
  console.log(`\nFound ${sources.length} active sources.\n`);
  let totalNew = 0;

  for (const source of sources) {
    const adapter = ADAPTERS[source.type];
    if (!adapter) { console.log(`  No adapter for "${source.type}"`); continue; }

    process.stdout.write(`  - ${source.name} ... `);
    let fetched;
    try { fetched = await adapter.fetch(source.config as Record<string, unknown>); }
    catch (err) { console.log(`fetch failed: ${String(err).slice(0, 80)}`); continue; }

    let added = 0, skipped = 0, embedded = 0;
    const CAP = Number(process.env.INGEST_CAP ?? 40);

    for (const j of fetched) {
      const postingHash = createHash('sha256')
        .update(`${j.company}|${j.title}|${j.location ?? ''}|${j.applyUrl}`).digest('hex');

      const existing = await db.select({ id: jobs.id }).from(jobs)
        .where(eq(jobs.postingHash, postingHash)).limit(1);

      if (existing[0]) {
        await db.update(jobs).set({ isActive: true }).where(eq(jobs.id, existing[0].id));
        skipped++; continue;
      }

      let embedding: number[] | null = null;
      if (embedded < CAP) {
        try { embedding = await embedText(`${j.title} at ${j.company}. ${j.description}`); embedded++; }
        catch { embedding = null; }
      }

      await db.insert(jobs).values({
        sourceId: source.id, externalId: j.externalId, postingHash,
        company: j.company, title: j.title, location: j.location,
        remoteType: j.remoteType, employmentType: j.employmentType, term: j.term,
        salaryMin: j.salaryMin, salaryMax: j.salaryMax, currency: j.currency,
        sponsorship: j.sponsorship, description: j.description, requirements: j.requirements,
        applyUrl: j.applyUrl, postedAt: j.postedAt, updatedAtSrc: j.postedAt,
        closesAt: j.closesAt, embedding,
      });
      added++;
    }

    await db.update(jobSources).set({ lastRunAt: new Date(), lastRunOk: true })
      .where(eq(jobSources.id, source.id));
    console.log(`+${added} new, ${skipped} existing (embedded ${embedded})`);
    totalNew += added;
  }
  console.log(`\nDone. ${totalNew} new jobs added.\n`);
}

main().then(() => process.exit(0)).catch(err => { console.error('\nFAILED:', err); process.exit(1); });
