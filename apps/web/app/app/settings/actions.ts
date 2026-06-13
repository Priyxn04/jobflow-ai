'use server';

import { auth } from '@clerk/nextjs/server';
import { db } from '@/lib/db/client';
import { users, preferences } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

async function requireUser() {
  const { userId: clerkId } = await auth();
  if (!clerkId) throw new Error('Unauthorized');
  const user = await db.query.users.findFirst({ where: eq(users.clerkId, clerkId) });
  if (!user) throw new Error('User not found');
  return user;
}

export async function saveProfileSettings(input: {
  fullName: string | null; phone: string | null;
  linkedinUrl: string | null; githubUrl: string | null; portfolioUrl: string | null;
  university: string | null; graduationDate: string | null; gpa: string | null;
  workAuth: string | null; needsSponsorship: boolean;
}) {
  const user = await requireUser();
  await db.update(users).set({
    fullName: input.fullName, phone: input.phone,
    linkedinUrl: input.linkedinUrl, githubUrl: input.githubUrl, portfolioUrl: input.portfolioUrl,
    university: input.university, graduationDate: input.graduationDate,
    gpa: input.gpa ? input.gpa : null,
    workAuth: input.workAuth, needsSponsorship: input.needsSponsorship,
    updatedAt: new Date(),
  }).where(eq(users.id, user.id));
  revalidatePath('/app/settings');
}

export async function savePreferenceSettings(input: {
  targetTerms: string[]; regions: string[]; industries: string[]; blockedCompanies: string[];
  matchThreshold: number; digestTime: string; digestTimezone: string; digestWeekdaysOnly: boolean;
}) {
  const user = await requireUser();
  await db.insert(preferences).values({ userId: user.id, ...input })
    .onConflictDoUpdate({ target: preferences.userId, set: input });
  revalidatePath('/app/settings');
}
