'use client';

import Link from 'next/link';
import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { saveJob } from '@/app/app/tracker/actions';
import { Bookmark, Check, Sparkles } from 'lucide-react';

export function SaveJobButton({ jobId, existingStatus }: {
  jobId: string;
  existingStatus?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  if (existingStatus) {
    return (
      <Button variant="secondary" disabled className="gap-1.5">
        <Check className="h-4 w-4" />
        In tracker — {existingStatus}
      </Button>
    );
  }

  return (
    <Button
      variant="outline"
      onClick={() => startTransition(async () => {
        await saveJob(jobId);
        router.refresh();
      })}
      disabled={isPending}
      className="gap-1.5"
    >
      <Bookmark className="h-4 w-4" />
      {isPending ? 'Saving…' : 'Save to tracker'}
    </Button>
  );
}

export function TailorResumeButton({
  jobId, resumeVersionId, size = 'default',
}: {
  jobId: string;
  resumeVersionId: string;
  size?: 'default' | 'sm' | 'lg';
}) {
  return (
    <Button asChild variant="outline" size={size} className="gap-1.5">
      <Link href={`/app/tailor/${jobId}?resume=${resumeVersionId}`}>
        <Sparkles className="h-4 w-4" />
        Tailor resume
      </Link>
    </Button>
  );
}
