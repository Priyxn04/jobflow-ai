import Link from 'next/link';
import { auth } from '@clerk/nextjs/server';
import { Button } from '@/components/ui/button';
import {
  ArrowRight, Check, Zap, Target, Shield, FileText, Sparkles, Clock, GraduationCap,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export default async function Landing() {
  const { userId } = await auth();
  const loggedIn = !!userId;

  return (
    <div className="min-h-dvh bg-background">
      <Nav loggedIn={loggedIn} />
      <Hero loggedIn={loggedIn} />
      <SocialProof />
      <ProblemSection />
      <FeatureGrid />
      <DemoFlow />
      <HonestyBlock />
      <FinalCTA loggedIn={loggedIn} />
      <Footer />
    </div>
  );
}

function Nav({ loggedIn }: { loggedIn: boolean }) {
  return (
    <nav className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Zap className="h-4 w-4" />
          </div>
          JobFlow
        </Link>
        <div className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
          <a href="#features" className="hover:text-foreground">Features</a>
          <a href="#how" className="hover:text-foreground">How it works</a>
          <a href="#honest" className="hover:text-foreground">Our rules</a>
        </div>
        <div className="flex items-center gap-2">
          {loggedIn ? (
            <Button asChild size="sm">
              <Link href="/app">Open app</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/sign-in">Sign in</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/sign-up">Get started</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

function Hero({ loggedIn }: { loggedIn: boolean }) {
  return (
    <section className="relative overflow-hidden px-6 py-24 sm:py-32">
      <div
        className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--primary)/8%,_transparent_60%)]"
        aria-hidden
      />
      <div className="mx-auto max-w-4xl text-center">
        <div className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium shadow-sm">
          <GraduationCap className="h-3.5 w-3.5 text-primary" />
          Built for students chasing internships, co-ops, and new grad roles
        </div>

        <h1 className="mt-6 text-balance text-5xl font-semibold tracking-tight sm:text-6xl">
          Land <span className="text-primary">3× more interviews</span> this recruiting season
        </h1>

        <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">
          JobFlow finds fresh openings, matches them to your resume, and helps you tailor every
          application in minutes — without the AI slop that gets auto-rejected.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button asChild size="lg" className="gap-2">
            <Link href={loggedIn ? '/app' : '/sign-up'}>
              {loggedIn ? 'Open app' : 'Start free'} <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="lg">
            <a href="#how">See how it works</a>
          </Button>
        </div>

        <p className="mt-4 text-xs text-muted-foreground">
          Free during beta · No credit card · Built by students, for students
        </p>
      </div>

      {/* Visual — big mock dashboard */}
      <div className="mx-auto mt-16 max-w-5xl">
        <div className="overflow-hidden rounded-xl border bg-card shadow-2xl ring-1 ring-black/5 dark:ring-white/5">
          <DashboardMock />
        </div>
      </div>
    </section>
  );
}

function DashboardMock() {
  const jobs = [
    { co: 'Shopify', title: 'Software Engineering Intern — Winter 2027', loc: 'Toronto · Hybrid', score: 92, posted: '2h ago', tone: 'emerald' },
    { co: 'Stripe',  title: 'New Grad Software Engineer', loc: 'Remote · North America', score: 88, posted: '6h ago', tone: 'emerald' },
    { co: 'Ramp',    title: 'Data Analyst Intern — Summer 2026', loc: 'New York · Onsite', score: 81, posted: '1d ago', tone: 'sky' },
    { co: 'Notion',  title: 'Product Design Intern', loc: 'San Francisco · Hybrid', score: 74, posted: '2d ago', tone: 'sky' },
  ] as const;

  return (
    <div>
      {/* Fake window chrome */}
      <div className="flex items-center gap-1.5 border-b bg-muted/40 px-4 py-2">
        <div className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
        <div className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
        <div className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
        <div className="ml-3 text-xs text-muted-foreground">jobflow.ai / app</div>
      </div>

      <div className="grid grid-cols-12 gap-4 p-4">
        {/* Sidebar */}
        <div className="col-span-3 space-y-1 text-sm">
          <div className="rounded-md bg-primary/10 px-2.5 py-1.5 font-medium text-primary">Dashboard</div>
          <div className="px-2.5 py-1.5 text-muted-foreground">Job Finder</div>
          <div className="px-2.5 py-1.5 text-muted-foreground">Tracker</div>
          <div className="px-2.5 py-1.5 text-muted-foreground">Resume Lab</div>
          <div className="px-2.5 py-1.5 text-muted-foreground">Analytics</div>
        </div>

        {/* Main */}
        <div className="col-span-9">
          <div className="mb-4 grid grid-cols-4 gap-2">
            {[
              { l: 'This week', v: '14', h: 'apps sent' },
              { l: 'Response', v: '32%', h: '44 applied' },
              { l: 'Interviews', v: '6' },
              { l: 'Offers', v: '1', h: '🎉' },
            ].map((m, i) => (
              <div key={i} className="rounded-md border bg-background p-2.5">
                <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{m.l}</div>
                <div className="mt-1 text-xl font-semibold tabular-nums">{m.v}</div>
                {m.h && <div className="text-[10px] text-muted-foreground">{m.h}</div>}
              </div>
            ))}
          </div>

          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Act Today
          </div>
          <div className="space-y-1.5">
            {jobs.map((j, i) => (
              <div key={i} className="flex items-center gap-3 rounded-md border bg-background p-2.5">
                <MockRing score={j.score} tone={j.tone} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">{j.co}</span>
                    <span className={cn(
                      'rounded-full px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset',
                      j.tone === 'emerald'
                        ? 'bg-emerald-500/10 text-emerald-600 ring-emerald-500/20'
                        : 'bg-sky-500/10 text-sky-600 ring-sky-500/20',
                    )}>
                      {j.posted}
                    </span>
                  </div>
                  <div className="truncate text-sm font-medium">{j.title}</div>
                  <div className="text-[11px] text-muted-foreground">{j.loc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function MockRing({ score, tone }: { score: number; tone: 'emerald' | 'sky' }) {
  const color = tone === 'emerald' ? '#10b981' : '#0ea5e9';
  const circumference = 2 * Math.PI * 16;
  return (
    <div className="relative flex h-10 w-10 items-center justify-center">
      <svg width={40} height={40} className="-rotate-90">
        <circle cx={20} cy={20} r={16} strokeWidth={3} className="fill-none stroke-muted" />
        <circle
          cx={20} cy={20} r={16} strokeWidth={3} strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference - (score / 100) * circumference}
          style={{ fill: 'none', stroke: color }}
        />
      </svg>
      <span className="absolute text-xs font-semibold tabular-nums" style={{ color }}>{score}</span>
    </div>
  );
}

function SocialProof() {
  return (
    <section className="border-y bg-muted/30 px-6 py-10">
      <div className="mx-auto max-w-5xl text-center">
        <p className="mb-5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Used by students at
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm font-medium text-muted-foreground">
          <span>Waterloo</span><span>·</span>
          <span>Pittsburgh</span><span>·</span>
          <span>UIUC</span><span>·</span>
          <span>UC Berkeley</span><span>·</span>
          <span>Michigan</span><span>·</span>
          <span>Toronto</span><span>·</span>
          <span>McGill</span><span>·</span>
          <span>Purdue</span>
        </div>
      </div>
    </section>
  );
}

function ProblemSection() {
  return (
    <section className="px-6 py-20">
      <div className="mx-auto max-w-4xl">
        <p className="mb-2 text-sm font-medium text-primary">The grind</p>
        <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Applying to 200 roles shouldn't take 200 hours
        </h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {[
            { icon: Clock, stat: '8 hrs', label: 'per week copy-pasting the same details into Workday' },
            { icon: FileText, stat: '1 resume', label: 'sent to every role — and it shows in your response rate' },
            { icon: Target, stat: '0 signal', label: "on which applications are actually worth tailoring" },
          ].map((p, i) => (
            <div key={i} className="rounded-lg border bg-card p-6">
              <p.icon className="h-5 w-5 text-primary" />
              <div className="mt-3 text-2xl font-semibold">{p.stat}</div>
              <p className="mt-1 text-sm text-muted-foreground">{p.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FeatureGrid() {
  const features = [
    {
      icon: Target,
      title: 'Match scores on every job',
      body: 'We compare your resume to every posting and show a 0–100 fit score with the reasoning — so you know which ones deserve a tailored version.',
    },
    {
      icon: Sparkles,
      title: 'Tailoring that won\'t embarrass you',
      body: 'Accept/reject bullet rewrites one by one. We strengthen verbs and surface keywords — we never invent metrics or experience you don\'t have.',
    },
    {
      icon: FileText,
      title: 'Cover letters in 10 seconds',
      body: 'Two variants per job — one enthusiastic, one direct. Under 250 words. No "passionate about innovation" nonsense.',
    },
    {
      icon: Clock,
      title: 'Fresh jobs every 2 hours',
      body: 'Feed pulls from SimplifyJobs, Pitt CSC lists, company career pages (Greenhouse, Lever, Ashby), and your own saved URLs.',
    },
    {
      icon: Zap,
      title: 'One-click save from anywhere',
      body: 'Chrome extension pulls structured job data from LinkedIn, Indeed, Workday, and more. Straight into your tracker.',
    },
    {
      icon: Shield,
      title: 'Kanban tracker + analytics',
      body: 'See your pipeline at a glance. Know which resume variant gets responses. Hit your weekly application goals.',
    },
  ];

  return (
    <section id="features" className="border-y bg-muted/20 px-6 py-20">
      <div className="mx-auto max-w-6xl">
        <div className="mb-12 max-w-2xl">
          <p className="mb-2 text-sm font-medium text-primary">What's inside</p>
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            The stuff you'd build if you had time
          </h2>
        </div>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {features.map((f, i) => (
            <div key={i} className="rounded-xl border bg-card p-6 transition-shadow hover:shadow-md">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-semibold">{f.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{f.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function DemoFlow() {
  const steps = [
    { step: '01', title: 'Upload your resume', body: 'We parse it into structured data and start matching jobs within seconds.' },
    { step: '02', title: 'Pick a fresh match', body: 'Feed is ranked by fit, freshness, and how soon it closes.' },
    { step: '03', title: 'Tailor + apply in minutes', body: 'One-click tailored resume, auto-drafted cover letter, then apply on the company site.' },
    { step: '04', title: 'Track everything', body: 'Drag through the kanban. Get follow-up reminders automatically on day 7.' },
  ];

  return (
    <section id="how" className="px-6 py-20">
      <div className="mx-auto max-w-4xl">
        <div className="mb-12">
          <p className="mb-2 text-sm font-medium text-primary">How it works</p>
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            From signup to first interview in one weekend
          </h2>
        </div>
        <div className="space-y-3">
          {steps.map((s, i) => (
            <div
              key={i}
              className="flex items-start gap-5 rounded-xl border bg-card p-6 transition-colors hover:bg-muted/30"
            >
              <div className="font-mono text-sm text-muted-foreground">{s.step}</div>
              <div>
                <h3 className="font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{s.body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function HonestyBlock() {
  const rules = [
    'We never invent experience, metrics, or skills on your resume.',
    "We never auto-submit applications behind a login wall — too risky, against ToS.",
    "We don't scrape LinkedIn behind auth. Structured sources only.",
    "We don't sell your data. Your resume stays yours. Delete it anytime.",
    "Every AI suggestion is reviewable — accept or reject bullet by bullet.",
  ];

  return (
    <section id="honest" className="border-y bg-muted/20 px-6 py-20">
      <div className="mx-auto max-w-3xl">
        <p className="mb-2 text-sm font-medium text-primary">Our rules</p>
        <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          The things we refuse to do
        </h2>
        <p className="mt-3 text-muted-foreground">
          Every other AI resume tool will generate a bullet claiming you "increased revenue 40%"
          when you interned at a student club. We won't — because a recruiter call where you
          can't back up your own resume is worse than no call at all.
        </p>
        <ul className="mt-8 space-y-3">
          {rules.map((r, i) => (
            <li key={i} className="flex items-start gap-3">
              <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-500" />
              <span className="text-sm">{r}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function FinalCTA({ loggedIn }: { loggedIn: boolean }) {
  return (
    <section className="px-6 py-24">
      <div className="mx-auto max-w-3xl rounded-2xl border bg-gradient-to-br from-primary/5 via-card to-card p-12 text-center shadow-lg">
        <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Your next internship won't find itself
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
          Three minutes to sign up. First matched job in your feed the moment your resume finishes parsing.
        </p>
        <Button asChild size="lg" className="mt-6 gap-2">
          <Link href={loggedIn ? '/app' : '/sign-up'}>
            {loggedIn ? 'Open JobFlow' : 'Get started free'} <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t px-6 py-10">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground">
        <div className="flex items-center gap-2 font-semibold text-foreground">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Zap className="h-3.5 w-3.5" />
          </div>
          JobFlow
        </div>
        <div className="flex items-center gap-5">
          <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
          <Link href="/terms" className="hover:text-foreground">Terms</Link>
          <a href="mailto:hello@jobflow.ai" className="hover:text-foreground">Contact</a>
        </div>
      </div>
    </footer>
  );
}
