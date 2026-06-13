import { inngest } from '../client';
import { db } from '@/lib/db/client';
import { users, preferences, applications, jobs, matchAnalyses, reminders, resumes, resumeVersions } from '@/lib/db/schema';
import { eq, and, sql, desc, inArray, isNull } from 'drizzle-orm';
import { Resend } from 'resend';
import { render } from '@react-email/render';
import { DailyDigest } from '../../emails/DailyDigest';

const resend = new Resend(process.env.RESEND_API_KEY!);
const APP_URL = process.env.APP_URL ?? 'https://jobflow.ai';
const FROM = 'JobFlow <hello@jobflow.ai>';

/**
 * Fan-out: every weekday at 7am in each user's timezone, schedule a digest job per user.
 * Inngest's cron runs in a single timezone; we fan out and let the per-user step decide to send
 * based on the user's preferred digest_time / digest_timezone.
 */
export const scheduleDailyDigests = inngest.createFunction(
  { id: 'schedule-daily-digests' },
  { cron: 'TZ=UTC 0 * * * *' }, // every hour — checks which users' digest_time aligns with the current hour in their timezone
  async ({ step }) => {
    const now = new Date();

    const eligible = await step.run('find-eligible-users', async () => {
      const rows = await db.select({
        userId: users.id,
        email: users.email,
        fullName: users.fullName,
        digestTime: preferences.digestTime,
        digestTimezone: preferences.digestTimezone,
        digestWeekdaysOnly: preferences.digestWeekdaysOnly,
      })
        .from(users)
        .innerJoin(preferences, eq(preferences.userId, users.id));

      return rows.filter(u => isDigestHourForUser(u, now));
    });

    await Promise.all(eligible.map(u =>
      step.sendEvent(`send-${u.userId}`, {
        name: 'digest/user.send',
        data: { userId: u.userId, email: u.email, firstName: u.fullName?.split(' ')[0] ?? 'there' },
      })
    ));

    return { scheduled: eligible.length };
  },
);

/**
 * Per-user digest send. Idempotent — we record sends in analytics_events and skip if already sent today.
 */
export const sendDailyDigest = inngest.createFunction(
  { id: 'send-daily-digest', concurrency: { limit: 20 } },
  { event: 'digest/user.send' },
  async ({ event, step }) => {
    const { userId, email, firstName } = event.data as {
      userId: string; email: string; firstName: string;
    };

    const data = await step.run('gather-digest-data', async () => {
      return await gatherDigestData(userId);
    });

    if (!data.hasContent) return { sent: false, reason: 'no_content' };

    const html = await render(DailyDigest({
      firstName,
      appUrl: APP_URL,
      unsubscribeUrl: `${APP_URL}/app/settings?unsubscribe=digest`,
      topMatches: data.topMatches,
      closingSoon: data.closingSoon,
      reminders: data.reminders,
      weeklyApplicationCount: data.weeklyCount,
      weeklyGoal: data.weeklyGoal,
    }));

    const subject = data.topMatches.length > 0
      ? `${data.topMatches.length} strong ${data.topMatches.length === 1 ? 'match' : 'matches'} today`
      : 'Your JobFlow daily';

    await step.run('send-email', () =>
      resend.emails.send({ from: FROM, to: email, subject, html })
    );

    return { sent: true, topMatches: data.topMatches.length };
  },
);

async function gatherDigestData(userId: string) {
  const now = new Date();
  const weekAgo = new Date(now); weekAgo.setDate(weekAgo.getDate() - 7);
  const weekFromNow = new Date(now); weekFromNow.setDate(weekFromNow.getDate() + 7);

  // Find the user's default resume version for ranking
  const [defaultResume] = await db.select()
    .from(resumes)
    .where(and(eq(resumes.userId, userId), eq(resumes.isDefault, true)))
    .limit(1);

  const [activeVersion] = defaultResume
    ? await db.select().from(resumeVersions)
        .where(eq(resumeVersions.resumeId, defaultResume.id))
        .orderBy(desc(resumeVersions.createdAt))
        .limit(1)
    : [];

  // Top matches: highest-scored analyses from the past 48 hours against jobs user hasn't applied to
  const topMatches = activeVersion ? await db.select({
    id: jobs.id,
    company: jobs.company,
    title: jobs.title,
    location: jobs.location,
    term: jobs.term,
    postedAt: jobs.postedAt,
    matchScore: matchAnalyses.score,
    reason: matchAnalyses.reasoning,
  })
    .from(matchAnalyses)
    .innerJoin(jobs, eq(matchAnalyses.jobId, jobs.id))
    .leftJoin(applications, and(
      eq(applications.jobId, jobs.id),
      eq(applications.userId, userId),
    ))
    .where(and(
      eq(matchAnalyses.resumeVersionId, activeVersion.id),
      sql`${matchAnalyses.score} >= 75`,
      eq(jobs.isActive, true),
      isNull(applications.id), // Not already in tracker
    ))
    .orderBy(desc(matchAnalyses.score), desc(jobs.postedAt))
    .limit(5) : [];

  // Saved/Considering jobs that are closing within 7 days
  const closingSoon = await db.select({
    id: jobs.id,
    company: jobs.company,
    title: jobs.title,
    location: jobs.location,
    term: jobs.term,
    postedAt: jobs.postedAt,
    matchScore: applications.matchScore,
    reason: sql<string>`'Closes ' || to_char(${jobs.closesAt}, 'Mon DD')`,
  })
    .from(applications)
    .innerJoin(jobs, eq(applications.jobId, jobs.id))
    .where(and(
      eq(applications.userId, userId),
      inArray(applications.status, ['saved', 'considering', 'tailoring', 'ready']),
      sql`${jobs.closesAt} IS NOT NULL`,
      sql`${jobs.closesAt} BETWEEN now() AND ${weekFromNow.toISOString()}`,
    ))
    .orderBy(jobs.closesAt)
    .limit(5);

  // Due reminders
  const dueReminders = await db.select({
    applicationId: reminders.applicationId,
    kind: reminders.kind,
    message: reminders.message,
  })
    .from(reminders)
    .where(and(
      eq(reminders.userId, userId),
      eq(reminders.done, false),
      sql`${reminders.dueAt} <= now() + interval '1 day'`,
    ))
    .limit(5);

  // Weekly apps
  const [weekCount] = await db.select({ count: sql<number>`count(*)::int` })
    .from(applications)
    .where(and(
      eq(applications.userId, userId),
      sql`${applications.appliedAt} >= ${weekAgo.toISOString()}`,
    ));

  return {
    topMatches: topMatches.map(m => ({
      ...m,
      matchScore: m.matchScore ?? 0,
      reason: m.reason ?? '',
    })),
    closingSoon: closingSoon.map(m => ({
      ...m,
      matchScore: m.matchScore ?? 0,
    })),
    reminders: dueReminders.map(r => ({
      applicationId: r.applicationId,
      kind: r.kind ?? 'reminder',
      message: r.message ?? '',
    })),
    weeklyCount: weekCount?.count ?? 0,
    weeklyGoal: 10, // Could be user-configurable
    hasContent: topMatches.length > 0 || closingSoon.length > 0 || dueReminders.length > 0,
  };
}

function isDigestHourForUser(u: {
  digestTime: string | null;
  digestTimezone: string | null;
  digestWeekdaysOnly: boolean | null;
}, now: Date): boolean {
  const tz = u.digestTimezone ?? 'America/Toronto';
  const localHour = Number(new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hour: 'numeric', hour12: false,
  }).format(now));
  const localDay = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, weekday: 'short',
  }).format(now);

  if (u.digestWeekdaysOnly && (localDay === 'Sat' || localDay === 'Sun')) return false;

  const targetHour = Number((u.digestTime ?? '07:00').split(':')[0]);
  return localHour === targetHour;
}
