import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { db } from '@/lib/db/client';
import { users, resumes, resumeVersions } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { uploadToR2 } from '@/lib/storage/r2';
import { extractRawText, parseAndEmbedResume } from '@/lib/resumes/service';
import { randomUUID } from 'crypto';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const { userId: clerkId } = await auth();
  if (!clerkId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = await db.query.users.findFirst({ where: eq(users.clerkId, clerkId) });
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const formData = await req.formData();
  const file = formData.get('file') as File | null;
  const name = (formData.get('name') as string | null) ?? 'My Resume';
  const roleFamily = (formData.get('roleFamily') as string | null) ?? null;

  if (!file) return NextResponse.json({ error: 'Missing file' }, { status: 400 });
  if (file.size > 10 * 1024 * 1024)
    return NextResponse.json({ error: 'File too large (10MB max)' }, { status: 413 });

  const ext = file.name.toLowerCase().split('.').pop();
  if (!['pdf', 'docx'].includes(ext ?? ''))
    return NextResponse.json({ error: 'Only PDF and DOCX supported' }, { status: 400 });

  const buffer = Buffer.from(await file.arrayBuffer());
  const fileType = ext as 'pdf' | 'docx';

  // 1. Upload raw file to R2
  const fileKey = `resumes/${user.id}/${randomUUID()}.${ext}`;
  await uploadToR2({ key: fileKey, body: buffer, contentType: file.type });

  // 2. Ensure a Resume row exists
  let [resume] = await db.select().from(resumes)
    .where(and(eq(resumes.userId, user.id), eq(resumes.name, name)))
    .limit(1);

  if (!resume) {
    const hasDefault = await db.select({ id: resumes.id }).from(resumes)
      .where(and(eq(resumes.userId, user.id), eq(resumes.isDefault, true)))
      .limit(1);
    [resume] = await db.insert(resumes).values({
      userId: user.id,
      name,
      roleFamily,
      isDefault: hasDefault.length === 0,
    }).returning();
  }

  // 3. Create version shell
  const [version] = await db.insert(resumeVersions).values({
    resumeId: resume.id,
    fileKey,
    fileType,
    versionLabel: `Uploaded ${new Date().toLocaleDateString()}`,
  }).returning();

  // 4. Extract + parse (blocking for UX clarity; fast enough at ~5-10s)
  try {
    const rawText = await extractRawText({ buffer, fileType });
    if (rawText.length < 100) {
      return NextResponse.json(
        { error: 'Could not extract text — is this a scanned PDF? Try re-exporting as text-based PDF.' },
        { status: 422 },
      );
    }

    const parsed = await parseAndEmbedResume({
      resumeVersionId: version.id,
      userId: user.id,
      rawText,
    });

    return NextResponse.json({
      resumeId: resume.id,
      versionId: version.id,
      parsed,
    });
  } catch (err) {
    console.error('Resume parsing failed', err);
    return NextResponse.json(
      { error: 'Parsing failed. The file was saved — you can retry from the resumes page.' },
      { status: 500 },
    );
  }
}
