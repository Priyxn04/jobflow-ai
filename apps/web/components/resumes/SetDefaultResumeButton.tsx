'use client';

import { useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { setDefaultResumeAction } from '@/app/app/resumes/actions';
import { Check } from 'lucide-react';

export function SetDefaultResumeButton({ resumeId }: { resumeId: string }) {
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={isPending}
      onClick={() => startTransition(() => setDefaultResumeAction(resumeId))}
      className="gap-1.5"
    >
      <Check className="h-3.5 w-3.5" />
      Set as default
    </Button>
  );
}
