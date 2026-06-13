'use client';

import { useState, useMemo } from 'react';
import { Check, X, AlertTriangle, Undo2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export interface Rewrite {
  originalIndex: number;
  original: string;
  improved: string | null;
  unchanged: boolean;
  reason: string;
  confidence: 'high' | 'medium' | 'low';
  fabricationRisk: boolean;
}

interface BulletDiffProps {
  rewrites: Rewrite[];
  onAccept: (acceptedIndices: number[]) => void;
  onAcceptAll?: () => void;
  saving?: boolean;
}

export function BulletDiff({ rewrites, onAccept, saving }: BulletDiffProps) {
  // Each bullet: 'pending' | 'accepted' | 'rejected'
  const [decisions, setDecisions] = useState<Record<number, 'accepted' | 'rejected' | null>>(() => {
    const init: Record<number, null> = {};
    rewrites.forEach(r => { if (!r.unchanged) init[r.originalIndex] = null; });
    return init;
  });

  const changeable = useMemo(() => rewrites.filter(r => !r.unchanged), [rewrites]);
  const acceptedCount = Object.values(decisions).filter(v => v === 'accepted').length;
  const pendingCount = Object.values(decisions).filter(v => v === null).length;

  function set(index: number, decision: 'accepted' | 'rejected' | null) {
    setDecisions(prev => ({ ...prev, [index]: decision }));
  }

  function acceptAllHighConfidence() {
    setDecisions(prev => {
      const next = { ...prev };
      for (const r of changeable) {
        if (next[r.originalIndex] === null && r.confidence === 'high' && !r.fabricationRisk) {
          next[r.originalIndex] = 'accepted';
        }
      }
      return next;
    });
  }

  function save() {
    const accepted = Object.entries(decisions)
      .filter(([, v]) => v === 'accepted')
      .map(([k]) => Number(k));
    onAccept(accepted);
  }

  return (
    <div className="space-y-4">
      {/* Sticky action bar */}
      <div className="sticky top-14 z-10 -mx-2 rounded-lg border bg-background/95 px-4 py-3 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm">
            <span className="font-semibold tabular-nums">{acceptedCount}</span>
            <span className="text-muted-foreground"> accepted · </span>
            <span className="font-semibold tabular-nums">{pendingCount}</span>
            <span className="text-muted-foreground"> pending · </span>
            <span className="font-semibold tabular-nums">{changeable.length}</span>
            <span className="text-muted-foreground"> total</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={acceptAllHighConfidence}>
              Accept all high-confidence
            </Button>
            <Button size="sm" onClick={save} disabled={saving || acceptedCount === 0}>
              {saving ? 'Creating version…' : `Save tailored version (${acceptedCount})`}
            </Button>
          </div>
        </div>
      </div>

      {/* Diff list */}
      <div className="space-y-3">
        {rewrites.map((r) => (
          <BulletCard
            key={r.originalIndex}
            rewrite={r}
            decision={decisions[r.originalIndex] ?? null}
            onDecision={(d) => set(r.originalIndex, d)}
          />
        ))}
      </div>
    </div>
  );
}

function BulletCard({
  rewrite, decision, onDecision,
}: {
  rewrite: Rewrite;
  decision: 'accepted' | 'rejected' | null;
  onDecision: (d: 'accepted' | 'rejected' | null) => void;
}) {
  if (rewrite.unchanged) {
    return (
      <article className="rounded-lg border bg-muted/20 p-4">
        <div className="mb-2 flex items-center gap-2">
          <Badge variant="secondary" className="text-xs">Left unchanged</Badge>
          <span className="text-xs text-muted-foreground">{rewrite.reason}</span>
        </div>
        <p className="text-sm text-muted-foreground">{rewrite.original}</p>
      </article>
    );
  }

  return (
    <article
      className={cn(
        'rounded-lg border p-4 transition-colors',
        decision === 'accepted' && 'border-emerald-500/40 bg-emerald-500/5',
        decision === 'rejected' && 'border-rose-500/40 bg-rose-500/5 opacity-60',
        !decision && 'bg-card',
      )}
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <ConfidenceBadge level={rewrite.confidence} />
        {rewrite.fabricationRisk && (
          <Badge variant="outline" className="gap-1 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400">
            <AlertTriangle className="h-3 w-3" />
            Review carefully
          </Badge>
        )}
        <span className="ml-auto text-xs text-muted-foreground">{rewrite.reason}</span>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <div className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Original
          </div>
          <p className="rounded-md border border-dashed bg-background px-3 py-2 text-sm leading-relaxed">
            {rewrite.original}
          </p>
        </div>
        <div>
          <div className="mb-1.5 text-xs font-medium uppercase tracking-wide text-emerald-600">
            Suggested
          </div>
          <p className="rounded-md border bg-background px-3 py-2 text-sm leading-relaxed">
            {rewrite.improved}
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-end gap-2">
        {decision !== null ? (
          <Button variant="ghost" size="sm" onClick={() => onDecision(null)}>
            <Undo2 className="mr-1.5 h-3.5 w-3.5" /> Undo
          </Button>
        ) : (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onDecision('rejected')}
              className="gap-1.5"
            >
              <X className="h-3.5 w-3.5" /> Keep original
            </Button>
            <Button
              size="sm"
              onClick={() => onDecision('accepted')}
              className="gap-1.5 bg-emerald-600 hover:bg-emerald-600/90"
            >
              <Check className="h-3.5 w-3.5" /> Accept
            </Button>
          </>
        )}
      </div>
    </article>
  );
}

function ConfidenceBadge({ level }: { level: 'high' | 'medium' | 'low' }) {
  const map = {
    high:   'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    medium: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-400',
    low:    'border-slate-500/40 bg-slate-500/10 text-slate-600 dark:text-slate-400',
  } as const;
  return (
    <Badge variant="outline" className={cn('text-xs capitalize', map[level])}>
      {level} confidence
    </Badge>
  );
}
