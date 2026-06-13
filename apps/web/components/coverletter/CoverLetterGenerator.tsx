'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { Sparkles, Copy, Check, Loader2, Download } from 'lucide-react';
import { generateCoverLetterAction, saveCoverLetterAction } from './actions';

interface Variant {
  label: string;
  body: string;
  wordCount: number;
}

interface Props {
  jobId: string;
  resumeVersionId: string;
  jobCompany: string;
  jobTitle: string;
}

export function CoverLetterGenerator({ jobId, resumeVersionId, jobCompany, jobTitle }: Props) {
  const [variants, setVariants] = useState<Variant[] | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [notes, setNotes] = useState('');
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function generate() {
    setGenerating(true);
    setError(null);
    try {
      const result = await generateCoverLetterAction({
        jobId,
        resumeVersionId,
        userNotes: notes.trim() || null,
      });
      setVariants(result.variants);
      setActiveIdx(0);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Generation failed.');
    } finally {
      setGenerating(false);
    }
  }

  function updateActive(newBody: string) {
    if (!variants) return;
    const updated = [...variants];
    updated[activeIdx] = {
      ...updated[activeIdx],
      body: newBody,
      wordCount: newBody.trim().split(/\s+/).filter(Boolean).length,
    };
    setVariants(updated);
  }

  async function copy() {
    if (!variants) return;
    await navigator.clipboard.writeText(variants[activeIdx].body);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function save() {
    if (!variants) return;
    startTransition(async () => {
      try {
        await saveCoverLetterAction({
          jobId,
          title: `${jobCompany} — ${jobTitle}`,
          body: variants[activeIdx].body,
        });
        setSaved(true);
        setTimeout(() => setSaved(false), 1500);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Save failed.');
      }
    });
  }

  if (!variants) {
    return (
      <Card className="p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold">Generate a cover letter</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              We'll write two variants — one enthusiastic, one direct — grounded in your actual resume.
              Under 250 words each. No fluff, no fabrication.
            </p>

            <div className="mt-4">
              <Label className="text-xs font-medium text-muted-foreground">
                Optional context (mention a referral, career fair conversation, specific team, etc.)
              </Label>
              <Textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Met Sarah from the infra team at the Waterloo career fair — she suggested I apply…"
                className="mt-1.5"
                rows={3}
              />
            </div>

            <Button onClick={generate} disabled={generating} className="mt-4 gap-2">
              {generating ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> Writing…</>
              ) : (
                <><Sparkles className="h-4 w-4" /> Generate</>
              )}
            </Button>
            {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
          </div>
        </div>
      </Card>
    );
  }

  const active = variants[activeIdx];
  const overLimit = active.wordCount > 250;

  return (
    <div className="space-y-4">
      {/* Variant switcher */}
      <div className="flex items-center gap-2">
        {variants.map((v, i) => (
          <button
            key={i}
            onClick={() => setActiveIdx(i)}
            className={cn(
              'rounded-full border px-3 py-1 text-sm transition-colors',
              i === activeIdx
                ? 'border-primary bg-primary text-primary-foreground'
                : 'hover:bg-muted/60',
            )}
          >
            {v.label}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          <span className={cn('tabular-nums', overLimit && 'text-rose-600 font-medium')}>
            {active.wordCount} / 250 words
          </span>
        </div>
      </div>

      {/* Editor */}
      <Textarea
        value={active.body}
        onChange={e => updateActive(e.target.value)}
        rows={18}
        className="font-serif text-[15px] leading-relaxed"
      />

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={generate} disabled={generating}>
          {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Regenerate
        </Button>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={copy} className="gap-1.5">
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </Button>
          <Button size="sm" onClick={save} className="gap-1.5">
            {saved ? <Check className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
            {saved ? 'Saved' : 'Save to library'}
          </Button>
        </div>
      </div>
      {error && <p className="text-sm text-rose-600">{error}</p>}
    </div>
  );
}
