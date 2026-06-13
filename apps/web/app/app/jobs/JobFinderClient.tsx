'use client';

import { useState, useMemo, useTransition } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { MatchRing } from '@/components/jobs/MatchRing';
import { FreshnessBadge } from '@/components/shared/FreshnessBadge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Search, SlidersHorizontal, X, MapPin, DollarSign, Calendar, ExternalLink, Bookmark, CheckCircle2 } from 'lucide-react';

export interface JobFinderRow {
  id: string;
  company: string;
  title: string;
  location: string | null;
  remoteType: string | null;
  employmentType: string | null;
  term: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  sponsorship: string | null;
  description: string | null;
  postedAt: Date | null;
  closesAt: Date | null;
  applyUrl: string;
  matchScore: number | null;
  applicationStatus: string | null;
  ranking: number;
}

interface Props {
  jobs: JobFinderRow[];
  initialParams: {
    term?: string;
    type?: string;
    remote?: string;
    minScore?: string;
    search?: string;
    sponsorship?: string;
  };
  availableTerms: string[];
  hasResume: boolean;
}

export function JobFinderClient({ jobs, initialParams, availableTerms, hasResume }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [, startTransition] = useTransition();

  const [search, setSearch] = useState(initialParams.search ?? '');
  const [term, setTerm] = useState(initialParams.term ?? '');
  const [type, setType] = useState(initialParams.type ?? '');
  const [remote, setRemote] = useState(initialParams.remote ?? '');
  const [minScore, setMinScore] = useState(Number(initialParams.minScore ?? 0));
  const [sponsorship, setSponsorship] = useState(initialParams.sponsorship ?? '');

  const [activeId, setActiveId] = useState<string | null>(jobs[0]?.id ?? null);

  const activeJob = useMemo(
    () => jobs.find(j => j.id === activeId) ?? null,
    [activeId, jobs],
  );

  function applyFilters() {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (term) params.set('term', term);
    if (type) params.set('type', type);
    if (remote) params.set('remote', remote);
    if (minScore > 0) params.set('minScore', String(minScore));
    if (sponsorship) params.set('sponsorship', sponsorship);

    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  function clearFilters() {
    setSearch(''); setTerm(''); setType(''); setRemote('');
    setMinScore(0); setSponsorship('');
    startTransition(() => router.push(pathname));
  }

  const activeFilterCount = [term, type, remote, sponsorship].filter(Boolean).length
    + (minScore > 0 ? 1 : 0)
    + (search ? 1 : 0);

  return (
    <div className="grid grid-cols-12 gap-6">
      {/* Filter rail */}
      <aside className="col-span-12 lg:col-span-3">
        <div className="sticky top-4 space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && applyFilters()}
              placeholder="Title or company…"
              className="pl-8"
            />
          </div>

          <FilterGroup
            label="Term"
            options={availableTerms.map(t => ({ value: t, label: t }))}
            value={term}
            onChange={setTerm}
          />

          <FilterGroup
            label="Type"
            options={[
              { value: 'intern', label: 'Intern' },
              { value: 'coop', label: 'Co-op' },
              { value: 'newgrad', label: 'New Grad' },
              { value: 'fulltime', label: 'Full-time' },
            ]}
            value={type}
            onChange={setType}
          />

          <FilterGroup
            label="Remote"
            options={[
              { value: 'remote', label: 'Remote' },
              { value: 'hybrid', label: 'Hybrid' },
              { value: 'onsite', label: 'Onsite' },
            ]}
            value={remote}
            onChange={setRemote}
          />

          <FilterGroup
            label="Sponsorship"
            options={[
              { value: 'offered', label: 'Sponsorship offered' },
              { value: 'not_required', label: 'I don\'t need sponsorship' },
            ]}
            value={sponsorship}
            onChange={setSponsorship}
          />

          <div>
            <label className="text-xs font-medium text-muted-foreground">
              Minimum match score: <span className="tabular-nums text-foreground">{minScore}</span>
            </label>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={minScore}
              onChange={e => setMinScore(Number(e.target.value))}
              className="mt-1.5 w-full accent-primary"
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            <Button onClick={applyFilters} className="flex-1">Apply</Button>
            {activeFilterCount > 0 && (
              <Button variant="ghost" onClick={clearFilters} size="icon" aria-label="Clear filters">
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </aside>

      {/* Job list */}
      <section className="col-span-12 lg:col-span-5">
        {!hasResume && (
          <div className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-sm">
            <strong>Heads up:</strong> upload a resume to unlock match scores.{' '}
            <Link href="/app/resumes" className="underline">Upload now</Link>
          </div>
        )}

        {jobs.length === 0 ? (
          <EmptyState onClear={clearFilters} hasFilters={activeFilterCount > 0} />
        ) : (
          <ul className="space-y-2">
            {jobs.map(job => (
              <JobListItem
                key={job.id}
                job={job}
                isActive={activeId === job.id}
                onClick={() => setActiveId(job.id)}
              />
            ))}
          </ul>
        )}
      </section>

      {/* Detail pane */}
      <aside className="col-span-12 lg:col-span-4">
        <div className="sticky top-4 max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-lg border bg-card">
          {activeJob ? (
            <JobDetailPane job={activeJob} />
          ) : (
            <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
              Select a job to preview
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

function FilterGroup({
  label, options, value, onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</label>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {options.map(opt => (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(value === opt.value ? '' : opt.value)}
            className={cn(
              'rounded-full border px-2.5 py-1 text-xs transition-colors',
              value === opt.value
                ? 'border-primary bg-primary text-primary-foreground'
                : 'hover:bg-muted/60',
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function JobListItem({ job, isActive, onClick }: {
  job: JobFinderRow;
  isActive: boolean;
  onClick: () => void;
}) {
  const isTracked = !!job.applicationStatus;

  return (
    <li>
      <button
        onClick={onClick}
        className={cn(
          'flex w-full items-center gap-3 rounded-lg border bg-card p-3 text-left transition-all',
          isActive
            ? 'border-primary ring-1 ring-primary'
            : 'hover:border-muted-foreground/40 hover:bg-muted/30',
        )}
      >
        <MatchRing score={job.matchScore} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{job.company}</span>
            {job.postedAt && <FreshnessBadge postedAt={job.postedAt} />}
          </div>
          <div className="mt-0.5 truncate text-sm font-semibold">{job.title}</div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            {job.location && <span className="truncate">{job.location}</span>}
            {job.term && <span>· {job.term}</span>}
            {job.remoteType && <span>· {job.remoteType}</span>}
          </div>
        </div>
        {isTracked && (
          <Badge variant="secondary" className="shrink-0 gap-1 text-[10px]">
            <CheckCircle2 className="h-3 w-3" />
            {job.applicationStatus}
          </Badge>
        )}
      </button>
    </li>
  );
}

function JobDetailPane({ job }: { job: JobFinderRow }) {
  return (
    <div className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm text-muted-foreground">{job.company}</div>
          <h2 className="mt-0.5 text-lg font-semibold leading-tight">{job.title}</h2>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {job.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" /> {job.location}
              </span>
            )}
            {job.term && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3 w-3" /> {job.term}
              </span>
            )}
            {(job.salaryMin || job.salaryMax) && (
              <span className="inline-flex items-center gap-1">
                <DollarSign className="h-3 w-3" />
                {job.salaryMin && job.salaryMax
                  ? `$${(job.salaryMin/1000).toFixed(0)}k–$${(job.salaryMax/1000).toFixed(0)}k`
                  : `$${((job.salaryMin ?? job.salaryMax)!/1000).toFixed(0)}k+`}
              </span>
            )}
          </div>
        </div>
        <MatchRing score={job.matchScore} size="md" />
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {job.employmentType && <Badge variant="secondary">{job.employmentType}</Badge>}
        {job.remoteType && <Badge variant="outline">{job.remoteType}</Badge>}
        {job.sponsorship === 'offered' && (
          <Badge className="bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20">
            Sponsorship offered
          </Badge>
        )}
      </div>

      <div className="mt-4 flex gap-2">
        <Button asChild variant="outline" className="flex-1">
          <Link href={`/app/jobs/${job.id}`}>
            <Bookmark className="mr-1.5 h-3.5 w-3.5" /> Details
          </Link>
        </Button>
        <Button asChild className="flex-1">
          <a href={job.applyUrl} target="_blank" rel="noopener noreferrer">
            Apply <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
          </a>
        </Button>
      </div>

      {job.description && (
        <div className="mt-5">
          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Description preview
          </div>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground line-clamp-[12]">
            {job.description.slice(0, 800)}
            {job.description.length > 800 && '…'}
          </p>
        </div>
      )}
    </div>
  );
}

function EmptyState({ onClear, hasFilters }: { onClear: () => void; hasFilters: boolean }) {
  return (
    <div className="rounded-lg border border-dashed p-12 text-center">
      <SlidersHorizontal className="mx-auto h-8 w-8 text-muted-foreground" />
      <h3 className="mt-3 font-semibold">No matches for these filters</h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
        {hasFilters
          ? 'Try loosening your filters, or lowering the minimum match score.'
          : "The feed refreshes every 2 hours. Check back soon or add a job source in Settings."}
      </p>
      {hasFilters && (
        <Button variant="outline" onClick={onClear} className="mt-4">
          Clear all filters
        </Button>
      )}
    </div>
  );
}
