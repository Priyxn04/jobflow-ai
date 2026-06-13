import Link from 'next/link';
import { auth, currentUser } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { UserButton } from '@clerk/nextjs';
import { db } from '@/lib/db/client';
import { users, applications, reminders } from '@/lib/db/schema';
import { eq, and, sql } from 'drizzle-orm';
import {
  LayoutDashboard, Briefcase, FileText, Kanban, BarChart3, Settings, Zap,
  Sparkles, Bell,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { userId: clerkId } = await auth();
  if (!clerkId) redirect('/sign-in');

  const user = await db.query.users.findFirst({ where: eq(users.clerkId, clerkId) });
  if (!user) redirect('/onboard');

  // Nav counts for badges
  const [{ savedCount }] = await db.select({
    savedCount: sql<number>`count(*) filter (where status in ('saved','considering','tailoring','ready'))::int`,
  }).from(applications).where(eq(applications.userId, user.id));

  const [{ dueReminders }] = await db.select({
    dueReminders: sql<number>`count(*)::int`,
  }).from(reminders).where(and(
    eq(reminders.userId, user.id),
    eq(reminders.done, false),
    sql`${reminders.dueAt} <= now() + interval '1 day'`,
  ));

  return (
    <div className="flex min-h-dvh">
      <Sidebar savedCount={savedCount ?? 0} dueReminders={dueReminders ?? 0} />
      <main className="flex-1 min-w-0">
        {children}
      </main>
    </div>
  );
}

function Sidebar({ savedCount, dueReminders }: { savedCount: number; dueReminders: number }) {
  const nav = [
    { href: '/app', label: 'Dashboard', icon: LayoutDashboard, badge: dueReminders ? { count: dueReminders, tone: 'amber' as const } : null },
    { href: '/app/jobs', label: 'Job Finder', icon: Briefcase },
    { href: '/app/tracker', label: 'Tracker', icon: Kanban, badge: savedCount ? { count: savedCount, tone: 'muted' as const } : null },
    { href: '/app/resumes', label: 'Resume Lab', icon: FileText },
    { href: '/app/cover-letters', label: 'Cover Letters', icon: Sparkles },
    { href: '/app/analytics', label: 'Analytics', icon: BarChart3 },
  ];

  return (
    <aside className="sticky top-0 hidden h-dvh w-60 flex-shrink-0 flex-col border-r bg-card md:flex">
      <div className="border-b px-5 py-4">
        <Link href="/app" className="flex items-center gap-2 font-semibold">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Zap className="h-4 w-4" />
          </div>
          JobFlow
        </Link>
      </div>

      <nav className="flex-1 space-y-0.5 p-2">
        {nav.map(item => (
          <Link
            key={item.href}
            href={item.href}
            className="group flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
          >
            <item.icon className="h-4 w-4" />
            <span className="flex-1">{item.label}</span>
            {item.badge && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-medium tabular-nums',
                  item.badge.tone === 'amber'
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                    : 'bg-muted text-muted-foreground',
                )}
              >
                {item.badge.count}
              </span>
            )}
          </Link>
        ))}
      </nav>

      <div className="border-t p-2">
        <Link
          href="/app/settings"
          className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
        >
          <Settings className="h-4 w-4" />
          Settings
        </Link>
        <div className="mt-2 flex items-center gap-2 rounded-md p-2">
          <UserButton afterSignOutUrl="/" appearance={{ elements: { avatarBox: 'h-7 w-7' } }} />
          <span className="text-xs text-muted-foreground">Account</span>
        </div>
      </div>
    </aside>
  );
}
