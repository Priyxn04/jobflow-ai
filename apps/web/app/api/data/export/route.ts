import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { db } from '@/lib/db/client';
import {
  users, resumes, resumeVersions, applications, applicationEvents,
  coverLetters, savedAnswers, recruiterContacts, preferences,
  matchAnalyses, reminders,
} from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

export const runtime = 'nodejs';

export async function GET() {
  const { userId: clerkId } = await auth();
  if (!clerkId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = await db.query.users.findFirst({ where: eq(users.clerkId, clerkId) });
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const [
    resumeRows, versionRows, appRows, eventRows, matchRows,
    coverRows, answerRows, contactRows, prefRow, reminderRows,
  ] = await Promise.all([
    db.select().from(resumes).where(eq(resumes.userId, user.id)),
    db.select({
      id: resumeVersions.id,
      resumeId: resumeVersions.resumeId,
      versionLabel: resumeVersions.versionLabel,
      fileKey: resumeVersions.fileKey,
      fileType: resumeVersions.fileType,
      parsedJson: resumeVersions.parsedJson,
      rawText: resumeVersions.rawText,
      tailoredFrom: resumeVersions.tailoredFrom,
      tailoredForJobId: resumeVersions.tailoredForJobId,
      createdAt: resumeVersions.createdAt,
    }).from(resumeVersions)
      .innerJoin(resumes, eq(resumeVersions.resumeId, resumes.id))
      .where(eq(resumes.userId, user.id)),
    db.select().from(applications).where(eq(applications.userId, user.id)),
    db.select({
      id: applicationEvents.id,
      applicationId: applicationEvents.applicationId,
      fromStatus: applicationEvents.fromStatus,
      toStatus: applicationEvents.toStatus,
      createdAt: applicationEvents.createdAt,
    }).from(applicationEvents)
      .innerJoin(applications, eq(applicationEvents.applicationId, applications.id))
      .where(eq(applications.userId, user.id)),
    db.select({
      id: matchAnalyses.id,
      resumeVersionId: matchAnalyses.resumeVersionId,
      jobId: matchAnalyses.jobId,
      score: matchAnalyses.score,
      reasoning: matchAnalyses.reasoning,
      keywordGaps: matchAnalyses.keywordGaps,
      computedAt: matchAnalyses.computedAt,
    }).from(matchAnalyses)
      .innerJoin(resumeVersions, eq(matchAnalyses.resumeVersionId, resumeVersions.id))
      .innerJoin(resumes, eq(resumeVersions.resumeId, resumes.id))
      .where(eq(resumes.userId, user.id)),
    db.select().from(coverLetters).where(eq(coverLetters.userId, user.id)),
    db.select().from(savedAnswers).where(eq(savedAnswers.userId, user.id)),
    db.select().from(recruiterContacts).where(eq(recruiterContacts.userId, user.id)),
    db.query.preferences.findFirst({ where: eq(preferences.userId, user.id) }),
    db.select().from(reminders).where(eq(reminders.userId, user.id)),
  ]);

  const archive = {
    exportedAt: new Date().toISOString(),
    exportVersion: 1,
    user: {
      id: user.id, email: user.email, fullName: user.fullName,
      phone: user.phone, linkedinUrl: user.linkedinUrl, githubUrl: user.githubUrl,
      portfolioUrl: user.portfolioUrl, university: user.university, degree: user.degree,
      graduationDate: user.graduationDate, gpa: user.gpa, workAuth: user.workAuth,
      needsSponsorship: user.needsSponsorship,
    },
    preferences: prefRow ?? null,
    resumes: resumeRows,
    resumeVersions: versionRows,
    applications: appRows,
    applicationEvents: eventRows,
    matchAnalyses: matchRows,
    coverLetters: coverRows,
    savedAnswers: answerRows,
    recruiterContacts: contactRows,
    reminders: reminderRows,
  };

  return new Response(JSON.stringify(archive, null, 2), {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="jobflow-export-${user.id.slice(0, 8)}.json"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
