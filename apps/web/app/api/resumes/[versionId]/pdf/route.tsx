import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { db } from '@/lib/db/client';
import { users, resumes, resumeVersions, jobs } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { renderToStream } from '@react-pdf/renderer';
import { ResumePDF } from '@/lib/pdf/ResumePDF';
import type { ParsedResume } from '@/lib/ai/schemas';

export const runtime = 'nodejs';
export const maxDuration = 30;

/**
 * GET /api/resumes/[versionId]/pdf
 * Streams a rendered PDF of the specified resume version. Returns 403 if the
 * version doesn't belong to the signed-in user.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ versionId: string }> },
) {
  const { userId: clerkId } = await auth();
  if (!clerkId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { versionId } = await params;

  // Ownership join
  const [row] = await db.select({
    parsed: resumeVersions.parsedJson,
    versionLabel: resumeVersions.versionLabel,
    resumeOwnerId: resumes.userId,
    tailoredJob: {
      company: jobs.company,
      title: jobs.title,
    },
  })
    .from(resumeVersions)
    .innerJoin(resumes, eq(resumeVersions.resumeId, resumes.id))
    .leftJoin(jobs, eq(resumeVersions.tailoredForJobId, jobs.id))
    .where(eq(resumeVersions.id, versionId))
    .limit(1);

  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const user = await db.query.users.findFirst({ where: eq(users.clerkId, clerkId) });
  if (!user || row.resumeOwnerId !== user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (!row.parsed) {
    return NextResponse.json(
      { error: 'Resume not yet parsed — please upload or re-parse first.' },
      { status: 422 },
    );
  }

  const filename = buildFilename({
    candidateName: (row.parsed as ParsedResume).personal.fullName,
    tailoredFor: row.tailoredJob?.company ?? null,
  });

  const stream = await renderToStream(<ResumePDF resume={row.parsed as ParsedResume} />);

  // Convert Node stream to Web stream for the Response
  const webStream = new ReadableStream({
    start(controller) {
      stream.on('data', chunk => controller.enqueue(new Uint8Array(chunk)));
      stream.on('end', () => controller.close());
      stream.on('error', err => controller.error(err));
    },
  });

  return new Response(webStream, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}

function buildFilename({ candidateName, tailoredFor }: {
  candidateName: string | null;
  tailoredFor: string | null;
}): string {
  const clean = (s: string) => s.replace(/[^a-zA-Z0-9-_ ]/g, '').trim().replace(/\s+/g, '_');
  const name = candidateName ? clean(candidateName) : 'Resume';
  if (tailoredFor) return `${name}_${clean(tailoredFor)}.pdf`;
  return `${name}.pdf`;
}
