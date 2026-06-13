'use client';

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { cn } from '@/lib/utils';
import { TrendingUp, Target, Award, Briefcase } from 'lucide-react';

interface Props {
  funnel: { saved: number; applied: number; responded: number; interviewed: number; offers: number };
  weeklyApps: { week: string; count: number }[];
  variantPerformance: Array<{ id: string; label: string; applied: number; responseRate: number; interviewRate: number }>;
  topCompanies: Array<{ company: string; count: number; stage: string }>;
}

export function AnalyticsClient({ funnel, weeklyApps, variantPerformance, topCompanies }: Props) {
  const responseRate = funnel.applied > 0 ? Math.round((funnel.responded / funnel.applied) * 100) : 0;
  const interviewRate = funnel.applied > 0 ? Math.round((funnel.interviewed / funnel.applied) * 100) : 0;
  const offerRate = funnel.applied > 0 ? Math.round((funnel.offers / funnel.applied) * 100) : 0;

  const paddedWeekly = padWeeks(weeklyApps, 12);
  const avgWeekly = Math.round(paddedWeekly.reduce((s, w) => s + w.count, 0) / Math.max(1, paddedWeekly.length));

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <header className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">Analytics</h1>
        <p className="mt-1 text-sm text-muted-foreground">How your pipeline is actually performing.</p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric icon={Briefcase} label="Total applied" value={funnel.applied} sub={`${funnel.saved} in pipeline`} />
        <Metric icon={Target} label="Response rate" value={`${responseRate}%`} sub={`${funnel.responded} of ${funnel.applied}`}
          tone={responseRate >= 20 ? 'good' : responseRate >= 10 ? 'ok' : 'low'} />
        <Metric icon={TrendingUp} label="Interview rate" value={`${interviewRate}%`} sub={`${funnel.interviewed} interviews`}
          tone={interviewRate >= 10 ? 'good' : interviewRate >= 5 ? 'ok' : 'low'} />
        <Metric icon={Award} label="Offer rate" value={`${offerRate}%`}
          sub={`${funnel.offers} ${funnel.offers === 1 ? 'offer' : 'offers'}`}
          tone={funnel.offers > 0 ? 'good' : 'ok'} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Funnel</h2>
          <div className="mt-4 space-y-2">
            <FunnelStep label="Applied" count={funnel.applied} max={funnel.applied} tone="bg-slate-500" />
            <FunnelStep label="Responded" count={funnel.responded} max={funnel.applied} tone="bg-sky-500" />
            <FunnelStep label="Interviewed" count={funnel.interviewed} max={funnel.applied} tone="bg-indigo-500" />
            <FunnelStep label="Offers" count={funnel.offers} max={funnel.applied} tone="bg-emerald-500" />
          </div>
        </section>

        <section className="rounded-xl border bg-card p-5">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Weekly velocity</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Avg <span className="font-medium tabular-nums text-foreground">{avgWeekly}</span> applications/week
            </p>
          </div>
          <div className="mt-4 h-40">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={paddedWeekly} margin={{ top: 10, right: 0, bottom: 0, left: -24 }}>
                <XAxis dataKey="week" tick={{ fontSize: 10, fill: 'currentColor' }} axisLine={false} tickLine={false} className="text-muted-foreground" />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'currentColor' }} axisLine={false} tickLine={false} width={40} className="text-muted-foreground" />
                <Tooltip cursor={{ fill: 'hsl(var(--muted))', opacity: 0.4 }}
                  contentStyle={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 6, fontSize: 12 }} />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {paddedWeekly.map((w, i) => (
                    <Cell key={i} fill={i === paddedWeekly.length - 1 ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground) / 0.4)'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-xl border bg-card p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Resume variant performance</h2>
        <p className="mt-1 text-xs text-muted-foreground">Which variants earn responses. Focus your tailoring on what's working.</p>
        {variantPerformance.length === 0 ? (
          <p className="mt-4 rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
            Not enough applications yet to compare variants.
          </p>
        ) : (
          <table className="mt-4 w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="pb-2 font-medium">Variant</th>
                <th className="pb-2 text-right font-medium">Applied</th>
                <th className="pb-2 text-right font-medium">Response</th>
                <th className="pb-2 text-right font-medium">Interview</th>
              </tr>
            </thead>
            <tbody>
              {variantPerformance.map(v => (
                <tr key={v.id} className="border-b last:border-0">
                  <td className="py-3 pr-3 font-medium">{v.label}</td>
                  <td className="py-3 text-right tabular-nums">{v.applied}</td>
                  <td className="py-3 text-right tabular-nums"><RateBadge rate={v.responseRate} /></td>
                  <td className="py-3 text-right tabular-nums"><RateBadge rate={v.interviewRate} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {topCompanies.length > 0 && (
        <section className="mt-6 rounded-xl border bg-card p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Top companies</h2>
          <ul className="mt-4 space-y-2">
            {topCompanies.map(c => (
              <li key={c.company} className="flex items-center justify-between border-b pb-2 last:border-0">
                <span className="font-medium">{c.company}</span>
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-muted-foreground">{c.count} {c.count === 1 ? 'role' : 'roles'}</span>
                  <StageBadge stage={c.stage} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Metric({ icon: Icon, label, value, sub, tone }: {
  icon: React.ComponentType<{ className?: string }>;
  label: string; value: string | number; sub?: string; tone?: 'good' | 'ok' | 'low';
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
        <Icon className="h-3.5 w-3.5 text-muted-foreground" />
      </div>
      <div className={cn('mt-2 text-2xl font-semibold tabular-nums',
        tone === 'good' && 'text-emerald-600 dark:text-emerald-400',
        tone === 'low' && 'text-muted-foreground')}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

function FunnelStep({ label, count, max, tone }: { label: string; count: number; max: number; tone: string }) {
  const pct = max > 0 ? (count / max) * 100 : 0;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-medium">{label}</span>
        <span className="tabular-nums text-muted-foreground">{count}</span>
      </div>
      <div className="h-6 w-full overflow-hidden rounded-md bg-muted">
        <div className={cn('h-full rounded-md transition-[width] duration-500', tone)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function RateBadge({ rate }: { rate: number }) {
  const tone = rate >= 20 ? 'text-emerald-600 dark:text-emerald-400'
    : rate >= 10 ? 'text-sky-600 dark:text-sky-400'
    : 'text-muted-foreground';
  return <span className={cn('font-semibold', tone)}>{rate}%</span>;
}

function StageBadge({ stage }: { stage: string }) {
  const map: Record<string, string> = {
    offer: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    final: 'bg-pink-500/10 text-pink-600 dark:text-pink-400',
    technical: 'bg-purple-500/10 text-purple-600 dark:text-purple-400',
    phone: 'bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400',
    oa: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
    applied: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
    other: 'bg-muted text-muted-foreground',
  };
  return (
    <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-medium capitalize', map[stage] ?? map.other)}>
      {stage === 'phone' ? 'phone screen' : stage}
    </span>
  );
}

function padWeeks(data: { week: string; count: number }[], count: number): { week: string; count: number }[] {
  if (data.length >= count) return data.slice(-count);
  const padding = Array.from({ length: count - data.length }, (_, i) => ({
    week: `-${count - data.length - i}w`,
    count: 0,
  }));
  return [...padding, ...data];
}
