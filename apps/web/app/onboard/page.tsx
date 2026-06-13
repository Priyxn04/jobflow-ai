import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db/client';
import { users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { OnboardingFlow } from './OnboardingFlow';

export const dynamic = 'force-dynamic';

export default async function OnboardPage() {
  const { userId: clerkId, sessionClaims } = await auth();
  if (!clerkId) redirect('/sign-in');

  // Ensure user row exists (created on first visit after Clerk signup)
  let user = await db.query.users.findFirst({ where: eq(users.clerkId, clerkId) });
  if (!user) {
    const email = (sessionClaims?.email as string) ?? '';
    const fullName = (sessionClaims?.name as string) ?? null;
    const [inserted] = await db.insert(users).values({
      clerkId,
      email,
      fullName,
    }).returning();
    user = inserted;
  }

  return <OnboardingFlow initialUser={{
    id: user.id,
    fullName: user.fullName,
    university: user.university,
    graduationDate: user.graduationDate?.toString() ?? null,
  }} />;
}
