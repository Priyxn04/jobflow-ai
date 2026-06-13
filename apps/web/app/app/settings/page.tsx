import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db/client';
import { users, preferences } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { listExtensionTokens } from '@/lib/extensions/actions';
import { SettingsClient } from './SettingsClient';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const { userId: clerkId } = await auth();
  if (!clerkId) redirect('/sign-in');

  const user = await db.query.users.findFirst({ where: eq(users.clerkId, clerkId) });
  if (!user) redirect('/onboard');

  const prefs = await db.query.preferences.findFirst({ where: eq(preferences.userId, user.id) });
  const tokens = await listExtensionTokens();

  return (
    <SettingsClient
      user={{
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        linkedinUrl: user.linkedinUrl,
        githubUrl: user.githubUrl,
        portfolioUrl: user.portfolioUrl,
        university: user.university,
        graduationDate: user.graduationDate?.toString() ?? null,
        gpa: user.gpa?.toString() ?? null,
        workAuth: user.workAuth,
        needsSponsorship: user.needsSponsorship ?? false,
      }}
      prefs={prefs ? {
        targetTerms: prefs.targetTerms ?? [],
        regions: prefs.regions ?? [],
        industries: prefs.industries ?? [],
        blockedCompanies: prefs.blockedCompanies ?? [],
        matchThreshold: prefs.matchThreshold ?? 70,
        digestTime: prefs.digestTime ?? '07:00',
        digestTimezone: prefs.digestTimezone ?? 'America/Toronto',
        digestWeekdaysOnly: prefs.digestWeekdaysOnly ?? false,
      } : null}
      tokens={tokens.map(t => ({
        id: t.id,
        label: t.label,
        lastUsedAt: t.lastUsedAt?.toISOString() ?? null,
        createdAt: t.createdAt.toISOString(),
      }))}
    />
  );
}
