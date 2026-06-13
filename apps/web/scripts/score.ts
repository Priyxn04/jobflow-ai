import 'dotenv/config';
import { db } from '../lib/db/client';
import { users, resumes, resumeVersions, jobs, matchAnalyses, applications } from '../lib/db/schema';
import { eq, and, desc, isNull } from 'drizzle-orm';
import { getOrComputeMatchAnalysis } from '../lib/matching/service';

async function main() {
  const [user] = await db.select().from(users).limit(1);
  if (!user) { console.log('No user found. Sign up first.'); return; }

  const [defaultResume] = await db.select().from(resumes)
    .where(and(eq(resumes.userId, user.id), eq(resumes.isDefault, true))).limit(1);
  if (!defaultResume) { console.log('No default resume. Upload one and set it as default.'); return; }

  const [version] = await db.select().from(resumeVersions)
    .where(eq(resumeVersions.resumeId, defaultResume.id))
    .orderBy(desc(resumeVersions.createdAt)).limit(1);
  if (!version) { console.log('No resume version found.'); return; }

  const CAP = Number(process.env.SCORE_CAP ?? 100);

  const toScore = await db.select({
    id: jobs.id, company: jobs.company, title: jobs.title,
  })
    .from(jobs)
    .leftJoin(matchAnalyses, and(
      eq(matchAnalyses.jobId, jobs.id),
      eq(matchAnalyses.resumeVersionId, version.id),
    ))
    .where(and(eq(jobs.isActive, true), isNull(matchAnalyses.id)))
    .orderBy(desc(jobs.postedAt))
    .limit(CAP);

  console.log(`\nScoring ${toScore.length} jobs against "${defaultResume.name}" (cap ${CAP})...\n`);

  let done = 0;
  for (const job of toScore) {
    try {
      const result = await getOrComputeMatchAnalysis({
        userId: user.id, resumeVersionId: version.id, jobId: job.id,
      });
      const score = (result as any).score ?? (result as any).fullAnalysis?.score ?? '?';
      done++;
      console.log(`  [${done}/${toScore.length}] ${score}  ${job.company} — ${job.title.slice(0, 50)}`);
      await db.update(applications)
        .set({ matchScore: typeof score === 'number' ? score : null })
        .where(and(eq(applications.userId, user.id), eq(applications.jobId, job.id)));
    } catch (err) {
      console.log(`  [skip] ${job.company} — ${String(err).slice(0, 60)}`);
    }
  }

  console.log(`\nDone. Scored ${done} jobs. Refresh /app/jobs — the match slider now works.\n`);
}

main().then(() => process.exit(0)).catch(err => { console.error('\nFAILED:', err); process.exit(1); });
