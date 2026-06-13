import { db } from '@/lib/db/client';
import { resumeVersions } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { generateStructured, embedText } from '@/lib/ai/client';
import { parsedResumeSchema, type ParsedResume } from '@/lib/ai/schemas';
import { PARSE_RESUME_SYSTEM, buildParseResumeUser } from '@/lib/ai/prompts';
import { extractText } from 'unpdf';
import mammoth from 'mammoth';

export async function extractRawText(params: {
  buffer: Buffer;
  fileType: 'pdf' | 'docx';
}): Promise<string> {
  if (params.fileType === 'pdf') {
    const { text } = await extractText(new Uint8Array(params.buffer), {
      mergePages: true,
    });
    return Array.isArray(text) ? text.join('\n') : text;
  }
  if (params.fileType === 'docx') {
    const { value } = await mammoth.extractRawText({ buffer: params.buffer });
    return value;
  }
  throw new Error(`Unsupported file type: ${params.fileType}`);
}

/**
 * Build a plain-text representation of a parsed resume suitable for embedding.
 * Concentrates the signal: skills, bullets, titles. Skips dates and addresses.
 */
export function buildEmbeddingText(parsed: ParsedResume): string {
  const parts: string[] = [];

  parts.push(parsed.experience
    .map(e => `${e.role} at ${e.company}. ${e.bullets.map(b => b.text).join(' ')}`)
    .join('\n'));

  parts.push(parsed.projects
    .map(p => `${p.name}: ${p.description ?? ''} Technologies: ${p.technologies.join(', ')}. ${p.bullets.join(' ')}`)
    .join('\n'));

  parts.push('Skills: ' + [
    ...parsed.skills.languages,
    ...parsed.skills.frameworks,
    ...parsed.skills.tools,
  ].join(', '));

  parts.push(parsed.education
    .map(e => `${e.degree ?? ''} ${e.fieldOfStudy ?? ''} ${e.school}. Relevant: ${e.relevantCourses.join(', ')}`)
    .join('\n'));

  return parts.filter(Boolean).join('\n\n');
}

export async function parseAndEmbedResume(params: {
  resumeVersionId: string;
  userId: string;
  rawText: string;
}) {
  const parsed = await generateStructured({
    model: 'quality',
    schema: parsedResumeSchema,
    system: PARSE_RESUME_SYSTEM,
    prompt: buildParseResumeUser(params.rawText),
    userId: params.userId,
    operation: 'parse_resume',
    temperature: 0.1, // deterministic extraction
  });

  const embeddingText = buildEmbeddingText(parsed);
  const embedding = await embedText(embeddingText);

  await db.update(resumeVersions)
    .set({
      parsedJson: parsed,
      rawText: params.rawText,
      embedding,
    })
    .where(eq(resumeVersions.id, params.resumeVersionId));

  return parsed;
}
