import { db } from '@/lib/db/client';
import { coverLetters, jobs, resumeVersions, users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { generateStructured } from '@/lib/ai/client';
import { coverLetterSchema, type ParsedResume } from '@/lib/ai/schemas';
import { COVER_LETTER_SYSTEM, buildCoverLetterUser } from '@/lib/ai/prompts';

export async function generateCoverLetterVariants(params: {
  userId: string;
  resumeVersionId: string;
  jobId: string;
  userNotes?: string | null;
}) {
  const [version] = await db.select().from(resumeVersions)
    .where(eq(resumeVersions.id, params.resumeVersionId)).limit(1);
  const [job] = await db.select().from(jobs)
    .where(eq(jobs.id, params.jobId)).limit(1);
  const [user] = await db.select().from(users)
    .where(eq(users.id, params.userId)).limit(1);

  if (!version?.parsedJson || !job || !user) throw new Error('Missing inputs');

  const output = await generateStructured({
    model: 'quality',
    schema: coverLetterSchema,
    system: COVER_LETTER_SYSTEM,
    prompt: buildCoverLetterUser({
      parsedResume: version.parsedJson,
      job: {
        company: job.company,
        title: job.title,
        description: job.description ?? '',
        term: job.term,
      },
      userNotes: params.userNotes ?? null,
      candidate: {
        fullName: user.fullName,
        university: user.university,
        graduationDate: user.graduationDate?.toString() ?? null,
      },
    }),
    userId: params.userId,
    operation: 'cover_letter',
    temperature: 0.6, // more varied for creative variants
  });

  return output;
}

export async function saveCoverLetter(params: {
  userId: string;
  jobId: string | null;
  title: string;
  body: string;
  isTemplate?: boolean;
}) {
  const [saved] = await db.insert(coverLetters).values({
    userId: params.userId,
    jobId: params.jobId,
    title: params.title,
    body: params.body,
    isTemplate: params.isTemplate ?? false,
  }).returning();
  return saved;
}
