import { Check, X, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  gaps: {
    present: string[];
    missing: string[];
    weak: string[];
  };
}

export function KeywordGapTable({ gaps }: Props) {
  return (
    <div className="rounded-lg border">
      <div className="border-b px-5 py-3">
        <h3 className="text-sm font-semibold">Keyword coverage</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          How your resume lines up against this posting's requirements.
        </p>
      </div>
      <div className="grid gap-px bg-border md:grid-cols-3">
        <Column
          title="Strong"
          icon={<Check className="h-4 w-4" />}
          tone="text-emerald-600 bg-emerald-500/5"
          items={gaps.present}
          emptyText="No clear matches found"
        />
        <Column
          title="Weak"
          icon={<AlertTriangle className="h-4 w-4" />}
          tone="text-amber-600 bg-amber-500/5"
          items={gaps.weak}
          emptyText="None"
        />
        <Column
          title="Missing"
          icon={<X className="h-4 w-4" />}
          tone="text-rose-600 bg-rose-500/5"
          items={gaps.missing}
          emptyText="Nothing missing — strong coverage"
        />
      </div>
    </div>
  );
}

function Column({ title, icon, tone, items, emptyText }: {
  title: string;
  icon: React.ReactNode;
  tone: string;
  items: string[];
  emptyText: string;
}) {
  return (
    <div className="bg-background p-5">
      <div className={cn('inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold', tone)}>
        {icon}
        {title}
        <span className="tabular-nums">({items.length})</span>
      </div>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{emptyText}</p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {items.map((item) => (
            <li
              key={item}
              className="rounded-md border bg-card px-2 py-1 text-xs font-medium"
            >
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
