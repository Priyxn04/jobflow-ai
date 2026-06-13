import { db } from '@/lib/db/client';
import { jobs, resumeVersions, resumes, matchAnalyses } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { generateStructured, embedText } from '@/lib/ai/client';
import { bulletRewriteSchema, type ParsedResume } from '@/lib/ai/schemas';
import { REWRITE_BULLETS_SYSTEM, buildRewriteBulletsUser } from '@/lib/ai/prompts';
import { buildEmbeddingText } from '@/lib/resumes/service';
import { getOrComputeMatchAnalysis } from '@/lib/matching/service';

/**
 * Flatten bullets from every experience and project into a single indexed list,
 * preserving origin so we can apply rewrites back to the right place.
 */
interface IndexedBullet {
  index: number;
  text: string;
  origin: { kind: 'experience' | 'project'; blockIndex: number; bulletIndex: number };
  company: string;
  role: string;
}

export function flattenBullets(parsed: ParsedResume): IndexedBullet[] {
  const result: IndexedBullet[] = [];
  let i = 0;

  parsed.experience.forEach((exp, blockIdx) => {
    exp.bullets.forEach((b, bulletIdx) => {
      result.push({
        index: i++,
        text: b.text,
        origin: { kind: 'experience', blockIndex: blockIdx, bulletIndex: bulletIdx },
        company: exp.company,
        role: exp.role,
      });
    });
  });

  parsed.projects.forEach((proj, blockIdx) => {
    proj.bullets.forEach((b, bulletIdx) => {
      result.push({
        index: i++,
        text: b,
        origin: { kind: 'project', blockIndex: blockIdx, bulletIndex: bulletIdx },
        company: proj.name,
        role: 'Project',
      });
    });
  });

  return result;
}

/**
 * Generate rewrite candidates for a (resume, job) pair.
 * Results are stored on the existing match_analysis row so the UI can load
 * match + rewrites in a single query.
 */
export async function generateBulletRewrites(params: {
  userId: string;
  resumeVersionId: string;
  jobId: string;
}) {
  const [version] = await db.select().from(resumeVersions)
    .where(eq(resumeVersions.id, params.resumeVersionId)).limit(1);
  const [job] = await db.select().from(jobs)
    .where(eq(jobs.id, params.jobId)).limit(1);
  if (!version?.parsedJson || !job) throw new Error('Missing inputs');

  const parsed = version.parsedJson as ParsedResume;
  const bullets = flattenBullets(parsed);

  // Get keyword gaps (reuse cached match analysis)
  const match = await getOrComputeMatchAnalysis({
    userId: params.userId,
    resumeVersionId: params.resumeVersionId,
    jobId: params.jobId,
  });
  const gaps = match.keywordGaps as { missing: string[]; weak: string[] } | null;

  const output = await generateStructured({
    model: 'quality',
    schema: bulletRewriteSchema,
    system: REWRITE_BULLETS_SYSTEM,
    prompt: buildRewriteBulletsUser({
      bullets: bullets.map(b => ({
        index: b.index,
        text: b.text,
        role: b.role,
        company: b.company,
      })),
      job: {
        company: job.company,
        title: job.title,
        description: job.description ?? '',
      },
      keywordGaps: {
        missing: gaps?.missing ?? [],
        weak: gaps?.weak ?? [],
      },
    }),
    userId: params.userId,
    operation: 'rewrite_bullets',
    temperature: 0.4,
  });

  // Persist on the match_analysis row
  await db.update(matchAnalyses)
    .set({ bulletRewrites: output })
    .where(eq(matchAnalyses.id, match.id));

  return { rewrites: output.rewrites, bullets };
}

/**
 * Apply accepted rewrites, producing a new resume_version forked from the source.
 * The new version is embedded and linked back to the source + the target job.
 */
export async function applyRewritesAndFork(params: {
  userId: string;
  sourceVersionId: string;
  jobId: string;
  acceptedIndices: number[];
  rewrites: Array<{
    originalIndex: number;
    improved: string | null;
    unchanged: boolean;
  }>;
  versionLabel?: string;
}) {
  const [source] = await db.select().from(resumeVersions)
    .where(eq(resumeVersions.id, params.sourceVersionId)).limit(1);
  if (!source?.parsedJson) throw new Error('Source resume has no parsed content');

  const parsed = structuredClone(source.parsedJson as ParsedResume);
  const bullets = flattenBullets(parsed);
  const rewriteByIndex = new Map(params.rewrites.map(r => [r.originalIndex, r]));

  for (const idx of params.acceptedIndices) {
    const rw = rewriteByIndex.get(idx);
    const target = bullets[idx];
    if (!rw || !target || rw.unchanged || !rw.improved) continue;

    if (target.origin.kind === 'experience') {
      parsed.experience[target.origin.blockIndex].bullets[target.origin.bulletIndex].text = rw.improved;
    } else {
      parsed.projects[target.origin.blockIndex].bullets[target.origin.bulletIndex] = rw.improved;
    }
  }

  const embeddingText = buildEmbeddingText(parsed);
  const embedding = await embedText(embeddingText);

  const [newVersion] = await db.insert(resumeVersions).values({
    resumeId: source.resumeId,
    versionLabel: params.versionLabel ?? `Tailored — ${new Date().toLocaleDateString()}`,
    fileKey: null,
    fileType: null,
    parsedJson: parsed,
    rawText: source.rawText,
    embedding,
    tailoredFrom: source.id,
    tailoredForJobId: params.jobId,
  }).returning();

  return newVersion;
}
