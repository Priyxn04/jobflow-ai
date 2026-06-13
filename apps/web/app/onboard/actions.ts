'use server';

import { auth } from '@clerk/nextjs/server';
import { db } from '@/lib/db/client';
import { users, preferences, jobSources } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

async function requireUser() {
  const { userId: clerkId } = await auth();
  if (!clerkId) throw new Error('Unauthorized');
  const user = await db.query.users.findFirst({ where: eq(users.clerkId, clerkId) });
  if (!user) throw new Error('User not found');
  return user;
}

export async function saveProfileStep(input: {
  fullName: string;
  university: string;
  graduationDate: string; // "YYYY-MM" from month input
  workAuth: string;
  needsSponsorship: boolean;
}) {
  const user = await requireUser();
  const gradDate = input.graduationDate ? `${input.graduationDate}-01` : null;
  await db.update(users).set({
    fullName: input.fullName || null,
    university: input.university || null,
    graduationDate: gradDate,
    workAuth: input.workAuth || null,
    needsSponsorship: input.needsSponsorship,
    updatedAt: new Date(),
  }).where(eq(users.id, user.id));
}

export async function savePreferencesStep(input: {
  roleFamilies: string[];
  terms: string[];
  regions: string[];
}) {
  const user = await requireUser();
  await db.insert(preferences).values({
    userId: user.id,
    targetTerms: input.terms,
    regions: input.regions,
    industries: input.roleFamilies,
    matchThreshold: 70,
  }).onConflictDoUpdate({
    target: preferences.userId,
    set: {
      targetTerms: input.terms,
      regions: input.regions,
      industries: input.roleFamilies,
    },
  });
}

export async function seedJobSourceStep(
  sources: Array<{ name: string; config: Record<string, unknown> & { type: string } }>,
) {
  // Idempotent — only adds sources that don't already exist by name.
  for (const s of sources) {
    const existing = await db.query.jobSources.findFirst({
      where: eq(jobSources.name, s.name),
    });
    if (existing) continue;
    await db.insert(jobSources).values({
      name: s.name,
      type: s.config.type,
      config: s.config,
      isActive: true,
    });
  }
}
