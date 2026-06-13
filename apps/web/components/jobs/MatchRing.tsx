import { cn } from '@/lib/utils';

interface MatchRingProps {
  score: number | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZES = {
  sm: { box: 40, stroke: 3, font: 'text-xs' },
  md: { box: 64, stroke: 5, font: 'text-base' },
  lg: { box: 96, stroke: 7, font: 'text-2xl' },
} as const;

export function MatchRing({ score, size = 'md', className }: MatchRingProps) {
  const cfg = SIZES[size];
  const radius = (cfg.box - cfg.stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = score ?? 0;
  const offset = circumference - (pct / 100) * circumference;

  const tone =
    score == null ? 'text-muted-foreground' :
    score >= 85 ? 'text-emerald-500' :
    score >= 70 ? 'text-sky-500' :
    score >= 55 ? 'text-amber-500' :
    'text-rose-500';

  return (
    <div
      className={cn('relative inline-flex items-center justify-center', className)}
      style={{ width: cfg.box, height: cfg.box }}
      aria-label={score != null ? `Match score ${score} out of 100` : 'Match score pending'}
    >
      <svg width={cfg.box} height={cfg.box} className="-rotate-90">
        <circle
          cx={cfg.box / 2}
          cy={cfg.box / 2}
          r={radius}
          strokeWidth={cfg.stroke}
          className="fill-none stroke-muted"
        />
        <circle
          cx={cfg.box / 2}
          cy={cfg.box / 2}
          r={radius}
          strokeWidth={cfg.stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={cn('fill-none transition-[stroke-dashoffset] duration-700 ease-out', tone)}
        />
      </svg>
      <span className={cn('absolute font-semibold tabular-nums', cfg.font, tone)}>
        {score == null ? '—' : score}
      </span>
    </div>
  );
}
