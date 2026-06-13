'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { BulletDiff, type Rewrite } from '@/components/resumes/BulletDiff';
import { generateRewritesAction, applyRewritesAction } from './actions';
import { Sparkles, Loader2 } from 'lucide-react';

interface Props {
  jobId: string;
  resumeVersionId: string;
  initialRewrites: Rewrite[] | null;
}

export function TailorClient({ jobId, resumeVersionId, initialRewrites }: Props) {
  const router = useRouter();
  const [rewrites, setRewrites] = useState<Rewrite[] | null>(initialRewrites);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  async function generate() {
    setGenerating(true);
    setError(null);
    try {
      const result = await generateRewritesAction({ jobId, resumeVersionId });
      setRewrites(result.rewrites);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setGenerating(false);
    }
  }

  function save(acceptedIndices: number[]) {
    if (!rewrites) return;
    startTransition(async () => {
      try {
        const { newVersionId } = await applyRewritesAction({
          jobId,
          sourceVersionId: resumeVersionId,
          acceptedIndices,
          rewrites: rewrites.map(r => ({
            originalIndex: r.originalIndex,
            improved: r.improved,
            unchanged: r.unchanged,
          })),
        });
        router.push(`/app/resumes/${newVersionId}`);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to save tailored version.');
      }
    });
  }

  if (!rewrites) {
    return (
      <div className="rounded-lg border border-dashed bg-card p-10 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Sparkles className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-semibold">Generate tailoring suggestions</h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
          We'll review each bullet and suggest stronger wording aligned to this job —
          without inventing experience. You can accept or reject each suggestion.
        </p>
        <Button onClick={generate} disabled={generating} className="mt-5 gap-2">
          {generating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Analyzing resume vs. JD…
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Generate rewrites
            </>
          )}
        </Button>
        {error && <p className="mt-3 text-sm text-rose-600">{error}</p>}
      </div>
    );
  }

  return (
    <div>
      {error && (
        <div className="mb-4 rounded-md border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-sm text-rose-700 dark:text-rose-400">
          {error}
        </div>
      )}
      <BulletDiff
        rewrites={rewrites}
        onAccept={save}
        saving={isPending}
      />
    </div>
  );
}
