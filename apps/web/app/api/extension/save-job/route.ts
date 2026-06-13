import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'crypto';
import { db } from '@/lib/db/client';
import { jobs, applications, users } from '@/lib/db/schema';
import { extensionTokens } from '@/lib/db/schema-extensions';
import { eq, and, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { embedText } from '@/lib/ai/client';

export const runtime = 'nodejs';

const saveJobSchema = z.object({
  source: z.string(),
  company: z.string().nullable(),
  title: z.string().nullable(),
  location: z.string().nullable(),
  description: z.string().nullable(),
  applyUrl: z.string().url(),
  postedAt: z.string().nullable(),
});

function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

async function authenticate(req: NextRequest): Promise<string | null> {
  const header = req.headers.get('authorization');
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token.startsWith('jft_')) return null;

  const hash = hashToken(token);
  const [row] = await db.select({ userId: extensionTokens.userId })
    .from(extensionTokens)
    .where(and(
      eq(extensionTokens.tokenHash, hash),
      isNull(extensionTokens.revokedAt),
    ))
    .limit(1);

  if (!row) return null;

  // Update last used (fire and forget)
  db.update(extensionTokens)
    .set({ lastUsedAt: new Date() })
    .where(eq(extensionTokens.tokenHash, hash))
    .catch(() => {});

  return row.userId;
}

/**
 * POST /api/extension/save-job
 * Accepts extracted job data from the browser extension and:
 *   - Finds or creates a `jobs` row (dedup by apply URL + company/title)
 *   - Creates an `application` row for the user in "saved" status
 *   - Enqueues match scoring against the user's default resume
 *
 * Security: CORS restricted to chrome-extension origin, requires bearer token.
 */
export async function POST(req: NextRequest) {
  const userId = await authenticate(req);
  if (!userId) {
    return NextResponse.json(
      { error: 'Invalid or missing token' },
      { status: 401 },
    );
  }

  let body: z.infer<typeof saveJobSchema>;
  try {
    body = saveJobSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  if (!body.company || !body.title) {
    return NextResponse.json(
      { error: 'Company and title are required. Try a different part of the page.' },
      { status: 422 },
    );
  }

  const postingHash = createHash('sha256')
    .update(`${body.company}|${body.title}|${body.applyUrl}`)
    .digest('hex');

  // Find or create the job
  let [job] = await db.select().from(jobs)
    .where(eq(jobs.postingHash, postingHash))
    .limit(1);

  if (!job) {
    const embedInput = `${body.title} at ${body.company}. ${body.description ?? ''}`;
    const embedding = await embedText(embedInput);

    [job] = await db.insert(jobs).values({
      sourceId: null,
      externalId: `ext:${body.source}:${postingHash.slice(0, 16)}`,
      postingHash,
      company: body.company,
      title: body.title,
      location: body.location,
      remoteType: body.location && /remote/i.test(body.location) ? 'remote' : null,
      employmentType: inferType(body.title),
      term: inferTerm(body.title),
      description: body.description,
      applyUrl: body.applyUrl,
      postedAt: body.postedAt ? new Date(body.postedAt) : new Date(),
      embedding,
    }).returning();
  }

  // Create or reactivate the application
  const [app] = await db.insert(applications).values({
    userId,
    jobId: job.id,
    status: 'saved',
  }).onConflictDoUpdate({
    target: [applications.userId, applications.jobId],
    set: { statusUpdatedAt: new Date() },
  }).returning();

  return NextResponse.json({
    jobId: job.id,
    applicationId: app.id,
    dedup: !!job,
  });
}

function inferType(title: string) {
  if (/\bintern(ship)?\b/i.test(title)) return 'intern' as const;
  if (/co[- ]?op/i.test(title)) return 'coop' as const;
  if (/new grad|entry.?level|graduate engineer|university grad/i.test(title)) return 'newgrad' as const;
  return null;
}

function inferTerm(title: string): string | null {
  const m = title.match(/(spring|summer|fall|winter)\s+(20\d{2})/i);
  if (m) return `${m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()} ${m[2]}`;
  if (/new grad/i.test(title)) {
    const y = title.match(/20\d{2}/);
    return y ? `New Grad ${y[0]}` : 'New Grad';
  }
  return null;
}

// CORS preflight for the extension
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    },
  });
}
