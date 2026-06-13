import { cn } from '@/lib/utils';
import { Clock } from 'lucide-react';

export function FreshnessBadge({ postedAt, className }: { postedAt: Date; className?: string }) {
  const now = Date.now();
  const ageMs = now - postedAt.getTime();
  const hours = ageMs / 3_600_000;
  const days = hours / 24;

  let label: string;
  let tone: string;

  if (hours < 1) {
    label = 'Just posted';
    tone = 'bg-emerald-500/10 text-emerald-600 ring-emerald-500/20';
  } else if (hours < 24) {
    label = `${Math.floor(hours)}h ago`;
    tone = 'bg-emerald-500/10 text-emerald-600 ring-emerald-500/20';
  } else if (days < 3) {
    label = `${Math.floor(days)}d ago`;
    tone = 'bg-sky-500/10 text-sky-600 ring-sky-500/20';
  } else if (days < 14) {
    label = `${Math.floor(days)}d ago`;
    tone = 'bg-muted text-muted-foreground ring-border';
  } else if (days < 30) {
    label = `${Math.floor(days / 7)}w ago`;
    tone = 'bg-amber-500/10 text-amber-600 ring-amber-500/20';
  } else {
    label = 'Over a month';
    tone = 'bg-rose-500/10 text-rose-600 ring-rose-500/20';
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        tone,
        className,
      )}
    >
      <Clock className="h-3 w-3" />
      {label}
    </span>
  );
}
