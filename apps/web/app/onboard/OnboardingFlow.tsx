'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { saveProfileStep, savePreferencesStep, seedJobSourceStep } from './actions';
import { UploadCloud, FileCheck2, Loader2, ArrowRight, GraduationCap, Target, Rss } from 'lucide-react';

type Step = 0 | 1 | 2 | 3;

interface InitialUser {
  id: string;
  fullName: string | null;
  university: string | null;
  graduationDate: string | null;
}

const ROLE_FAMILIES = [
  { id: 'swe',     label: 'Software Engineering' },
  { id: 'data',    label: 'Data / Analytics' },
  { id: 'product', label: 'Product' },
  { id: 'analyst', label: 'Business Analyst' },
  { id: 'design',  label: 'Design / UX' },
] as const;

const TERMS = [
  'Summer 2026', 'Fall 2026', 'Winter 2027', 'Spring 2027', 'Summer 2027', 'New Grad 2026', 'New Grad 2027',
] as const;

const REGIONS = [
  'Canada', 'United States', 'Remote (North America)', 'Remote (Global)', 'Europe', 'Other',
] as const;

const SOURCES = [
  { id: 'simplify-summer-2026',
    label: 'SimplifyJobs — Summer 2026 Internships',
    description: 'Community-maintained list of SWE/DS internship postings.',
    config: {
      type: 'github_list',
      rawUrl: 'https://raw.githubusercontent.com/SimplifyJobs/Summer2026-Internships/dev/.github/scripts/listings.json',
      term: 'Summer 2026',
    },
  },
  { id: 'simplify-new-grad',
    label: 'SimplifyJobs — New Grad Roles',
    description: 'Full-time new grad SWE positions.',
    config: {
      type: 'github_list',
      rawUrl: 'https://raw.githubusercontent.com/SimplifyJobs/New-Grad-Positions/dev/.github/scripts/listings.json',
      term: 'New Grad 2026',
    },
  },
  { id: 'pitt-csc',
    label: 'Pitt CSC — Internships',
    description: 'Curated list from Pitt Computer Science Club.',
    config: {
      type: 'github_list',
      rawUrl: 'https://raw.githubusercontent.com/SimplifyJobs/Summer2026-Internships/dev/.github/scripts/listings.json',
      term: 'Summer 2026',
    },
  },
] as const;

export function OnboardingFlow({ initialUser }: { initialUser: InitialUser }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(0);
  const [saving, setSaving] = useState(false);

  const [profile, setProfile] = useState({
    fullName: initialUser.fullName ?? '',
    university: initialUser.university ?? '',
    graduationDate: initialUser.graduationDate ?? '',
    workAuth: '',
    needsSponsorship: false,
  });

  const [prefs, setPrefs] = useState({
    roleFamilies: [] as string[],
    terms: [] as string[],
    regions: [] as string[],
  });

  const [resumeStatus, setResumeStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
  const [resumeError, setResumeError] = useState<string | null>(null);

  const [selectedSources, setSelectedSources] = useState<string[]>(['simplify-summer-2026']);

  async function handleResumeUpload(file: File) {
    setResumeStatus('uploading');
    setResumeError(null);
    const fd = new FormData();
    fd.append('file', file);
    fd.append('name', 'Primary Resume');

    try {
      const res = await fetch('/api/resumes/upload', { method: 'POST', body: fd });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Upload failed');
      setResumeStatus('success');
    } catch (e) {
      setResumeStatus('error');
      setResumeError(e instanceof Error ? e.message : 'Something went wrong.');
    }
  }

  async function goNext() {
    setSaving(true);
    try {
      if (step === 0) await saveProfileStep(profile);
      if (step === 2) await savePreferencesStep(prefs);
      if (step === 3) {
        const chosen = SOURCES.filter(s => selectedSources.includes(s.id));
        await seedJobSourceStep(chosen.map(s => ({ name: s.label, config: s.config })));
        router.push('/app');
        return;
      }
      setStep((step + 1) as Step);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-2xl flex-col px-6 py-10">
      <ProgressBar step={step} total={4} />

      <div className="mt-10 flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            {step === 0 && (
              <StepShell
                icon={<GraduationCap className="h-5 w-5" />}
                eyebrow="Step 1 of 4"
                title="Tell us about you"
                subtitle="Takes 30 seconds. Helps us match roles to your term and eligibility."
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Full name">
                    <Input
                      value={profile.fullName}
                      onChange={e => setProfile({ ...profile, fullName: e.target.value })}
                      placeholder="Priyan Patel"
                    />
                  </Field>
                  <Field label="University">
                    <Input
                      value={profile.university}
                      onChange={e => setProfile({ ...profile, university: e.target.value })}
                      placeholder="University of Waterloo"
                    />
                  </Field>
                  <Field label="Expected graduation">
                    <Input
                      type="month"
                      value={profile.graduationDate}
                      onChange={e => setProfile({ ...profile, graduationDate: e.target.value })}
                    />
                  </Field>
                  <Field label="Work authorization">
                    <select
                      value={profile.workAuth}
                      onChange={e => setProfile({ ...profile, workAuth: e.target.value })}
                      className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                    >
                      <option value="">Select…</option>
                      <option>Canadian citizen</option>
                      <option>Canadian PR</option>
                      <option>US citizen</option>
                      <option>US green card</option>
                      <option>F1-OPT / CPT</option>
                      <option>Other</option>
                    </select>
                  </Field>
                </div>
                <label className="mt-5 flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={profile.needsSponsorship}
                    onCheckedChange={v => setProfile({ ...profile, needsSponsorship: !!v })}
                  />
                  I'll need visa sponsorship for some roles
                </label>
              </StepShell>
            )}

            {step === 1 && (
              <StepShell
                icon={<UploadCloud className="h-5 w-5" />}
                eyebrow="Step 2 of 4"
                title="Upload your resume"
                subtitle="We parse it into structured data so we can match it against job postings."
              >
                <ResumeUpload
                  status={resumeStatus}
                  error={resumeError}
                  onFile={handleResumeUpload}
                />
                <p className="mt-4 text-xs text-muted-foreground">
                  PDF or DOCX, under 10 MB. You can add more versions later.
                </p>
              </StepShell>
            )}

            {step === 2 && (
              <StepShell
                icon={<Target className="h-5 w-5" />}
                eyebrow="Step 3 of 4"
                title="What are you looking for?"
                subtitle="We'll rank jobs to match. You can change these anytime."
              >
                <Group
                  label="Role families"
                  options={ROLE_FAMILIES.map(r => ({ id: r.id, label: r.label }))}
                  selected={prefs.roleFamilies}
                  onChange={v => setPrefs({ ...prefs, roleFamilies: v })}
                />
                <Group
                  label="Target terms"
                  options={TERMS.map(t => ({ id: t, label: t }))}
                  selected={prefs.terms}
                  onChange={v => setPrefs({ ...prefs, terms: v })}
                />
                <Group
                  label="Regions"
                  options={REGIONS.map(r => ({ id: r, label: r }))}
                  selected={prefs.regions}
                  onChange={v => setPrefs({ ...prefs, regions: v })}
                />
              </StepShell>
            )}

            {step === 3 && (
              <StepShell
                icon={<Rss className="h-5 w-5" />}
                eyebrow="Step 4 of 4"
                title="Seed your feed"
                subtitle="Pick one or more sources. We'll keep them fresh every 2 hours."
              >
                <div className="space-y-2">
                  {SOURCES.map(s => {
                    const on = selectedSources.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedSources(
                          on ? selectedSources.filter(x => x !== s.id) : [...selectedSources, s.id]
                        )}
                        className={cn(
                          'flex w-full items-start gap-3 rounded-lg border p-4 text-left transition-colors',
                          on ? 'border-primary bg-primary/5' : 'hover:bg-muted/40',
                        )}
                      >
                        <div className={cn(
                          'mt-0.5 flex h-5 w-5 items-center justify-center rounded-full border',
                          on ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground',
                        )}>
                          {on && <FileCheck2 className="h-3 w-3" />}
                        </div>
                        <div>
                          <div className="font-medium">{s.label}</div>
                          <div className="mt-0.5 text-xs text-muted-foreground">{s.description}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </StepShell>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="mt-8 flex items-center justify-between">
        <Button
          variant="ghost"
          onClick={() => setStep(Math.max(0, step - 1) as Step)}
          disabled={step === 0 || saving}
        >
          Back
        </Button>
        <div className="flex items-center gap-2">
          {step < 3 && (
            <Button variant="ghost" onClick={() => setStep((step + 1) as Step)} disabled={saving}>
              Skip
            </Button>
          )}
          <Button onClick={goNext} disabled={saving} className="gap-1.5">
            {saving ? (
              <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</>
            ) : step === 3 ? (
              <>Enter JobFlow <ArrowRight className="h-4 w-4" /></>
            ) : (
              <>Continue <ArrowRight className="h-4 w-4" /></>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

function ProgressBar({ step, total }: { step: number; total: number }) {
  const pct = ((step + 1) / total) * 100;
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <motion.div
        className="h-full bg-primary"
        initial={false}
        animate={{ width: `${pct}%` }}
        transition={{ type: 'spring', damping: 24, stiffness: 220 }}
      />
    </div>
  );
}

function StepShell({ icon, eyebrow, title, subtitle, children }: {
  icon: React.ReactNode; eyebrow: string; title: string; subtitle: string; children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {icon}{eyebrow}
      </div>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
      <div className="mt-6">{children}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function Group({ label, options, selected, onChange }: {
  label: string;
  options: { id: string; label: string }[];
  selected: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <div className="mb-5">
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {options.map(opt => {
          const on = selected.includes(opt.id);
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(on ? selected.filter(x => x !== opt.id) : [...selected, opt.id])}
              className={cn(
                'rounded-full border px-3 py-1 text-sm transition-colors',
                on ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted/60',
              )}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ResumeUpload({ status, error, onFile }: {
  status: 'idle' | 'uploading' | 'success' | 'error';
  error: string | null;
  onFile: (file: File) => void;
}) {
  const [drag, setDrag] = useState(false);
  return (
    <label
      className={cn(
        'flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-12 text-center transition-colors',
        drag ? 'border-primary bg-primary/5' : 'hover:bg-muted/40',
      )}
      onDragOver={e => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={e => {
        e.preventDefault();
        setDrag(false);
        const f = e.dataTransfer.files[0];
        if (f) onFile(f);
      }}
    >
      <input
        type="file"
        accept=".pdf,.docx"
        className="sr-only"
        onChange={e => e.target.files?.[0] && onFile(e.target.files[0])}
      />
      {status === 'uploading' ? (
        <>
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="mt-3 text-sm">Parsing your resume…</p>
        </>
      ) : status === 'success' ? (
        <>
          <FileCheck2 className="h-8 w-8 text-emerald-500" />
          <p className="mt-3 text-sm font-medium">Resume parsed successfully</p>
          <p className="mt-0.5 text-xs text-muted-foreground">You can review the structured version later.</p>
        </>
      ) : (
        <>
          <UploadCloud className="h-8 w-8 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">Drop your resume here, or click to browse</p>
          <p className="mt-0.5 text-xs text-muted-foreground">PDF or DOCX · 10 MB max</p>
          {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
        </>
      )}
    </label>
  );
}
