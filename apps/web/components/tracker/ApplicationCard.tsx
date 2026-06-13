import Link from 'next/link';
import { MatchRing } from '@/components/jobs/MatchRing';
import { cn } from '@/lib/utils';
import type { TrackerApp } from './KanbanBoard';
import { MapPin, Calendar, ExternalLink } from 'lucide-react';

export function ApplicationCard({ app, dragging }: { app: TrackerApp; dragging?: boolean }) {
  const daysSinceUpdate = Math.floor(
    (Date.now() - new Date(app.statusUpdatedAt).getTime()) / 86_400_000
  );
  const isStale = daysSinceUpdate > 7 && !['offer', 'rejected', 'archived'].includes(app.status);

  return (
    <article
      className={cn(
        'group relative rounded-lg border bg-card p-3 shadow-sm transition-shadow',
        !dragging && 'hover:shadow-md',
        dragging && 'rotate-1 shadow-lg',
      )}
    >
      {isStale && (
        <div className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-background"
             aria-label={`Stale — no update in ${daysSinceUpdate} days`} />
      )}
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-medium text-muted-foreground">{app.job.company}</div>
          <Link
            href={`/app/jobs/${app.job.id}`}
            className="mt-0.5 line-clamp-2 text-sm font-semibold leading-tight hover:underline"
          >
            {app.job.title}
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {app.job.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {app.job.location.length > 20 ? app.job.location.slice(0, 20) + '…' : app.job.location}
              </span>
            )}
            {app.job.term && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3 w-3" /> {app.job.term}
              </span>
            )}
          </div>
        </div>
        {app.matchScore != null && <MatchRing score={app.matchScore} size="sm" />}
      </div>
      <div className="mt-2 flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
          {daysSinceUpdate === 0 ? 'Today' : `${daysSinceUpdate}d ago`}
        </span>
        <a
          href={app.job.applyUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-muted-foreground opacity-0 transition-opacity hover:text-foreground group-hover:opacity-100"
          aria-label="Open job posting"
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </article>
  );
}
