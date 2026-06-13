'use client';

import { useState, useTransition } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { saveProfileSettings, savePreferenceSettings } from './actions';
import { createExtensionToken, revokeExtensionToken } from '@/lib/extensions/actions';
import { Key, Copy, Check, Trash2, AlertTriangle, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  user: {
    id: string; fullName: string | null; email: string; phone: string | null;
    linkedinUrl: string | null; githubUrl: string | null; portfolioUrl: string | null;
    university: string | null; graduationDate: string | null; gpa: string | null;
    workAuth: string | null; needsSponsorship: boolean;
  };
  prefs: {
    targetTerms: string[]; regions: string[]; industries: string[]; blockedCompanies: string[];
    matchThreshold: number; digestTime: string; digestTimezone: string; digestWeekdaysOnly: boolean;
  } | null;
  tokens: Array<{ id: string; label: string | null; lastUsedAt: string | null; createdAt: string }>;
}

export function SettingsClient({ user, prefs, tokens }: Props) {
  return (
    <div className="mx-auto max-w-3xl px-6 py-8">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      </header>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="preferences">Preferences</TabsTrigger>
          <TabsTrigger value="integrations">Integrations</TabsTrigger>
          <TabsTrigger value="data">Data</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="mt-4"><ProfilePanel user={user} /></TabsContent>
        <TabsContent value="preferences" className="mt-4"><PreferencesPanel prefs={prefs} /></TabsContent>
        <TabsContent value="integrations" className="mt-4"><IntegrationsPanel initialTokens={tokens} /></TabsContent>
        <TabsContent value="data" className="mt-4"><DataPanel /></TabsContent>
      </Tabs>
    </div>
  );
}

function ProfilePanel({ user }: { user: Props['user'] }) {
  const [form, setForm] = useState(user);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await saveProfileSettings(form);
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } finally { setSaving(false); }
  }

  return (
    <div className="rounded-xl border bg-card p-6">
      <h2 className="font-semibold">Profile</h2>
      <p className="text-xs text-muted-foreground">Used across cover letters, applications, and matching.</p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="Full name">
          <Input value={form.fullName ?? ''} onChange={e => setForm({ ...form, fullName: e.target.value })} />
        </Field>
        <Field label="Email"><Input value={form.email} disabled /></Field>
        <Field label="Phone">
          <Input value={form.phone ?? ''} onChange={e => setForm({ ...form, phone: e.target.value })} />
        </Field>
        <Field label="University">
          <Input value={form.university ?? ''} onChange={e => setForm({ ...form, university: e.target.value })} />
        </Field>
        <Field label="Graduation">
          <Input type="month"
            value={form.graduationDate ? form.graduationDate.slice(0, 7) : ''}
            onChange={e => setForm({ ...form, graduationDate: e.target.value ? `${e.target.value}-01` : null })} />
        </Field>
        <Field label="GPA">
          <Input value={form.gpa ?? ''} placeholder="3.85" onChange={e => setForm({ ...form, gpa: e.target.value })} />
        </Field>
        <Field label="LinkedIn URL">
          <Input value={form.linkedinUrl ?? ''} onChange={e => setForm({ ...form, linkedinUrl: e.target.value })} />
        </Field>
        <Field label="GitHub URL">
          <Input value={form.githubUrl ?? ''} onChange={e => setForm({ ...form, githubUrl: e.target.value })} />
        </Field>
        <Field label="Portfolio URL">
          <Input value={form.portfolioUrl ?? ''} onChange={e => setForm({ ...form, portfolioUrl: e.target.value })} />
        </Field>
        <Field label="Work authorization">
          <select value={form.workAuth ?? ''} onChange={e => setForm({ ...form, workAuth: e.target.value })}
            className="h-9 w-full rounded-md border bg-background px-3 text-sm">
            <option value="">Select…</option>
            <option>Canadian citizen</option>
            <option>Canadian PR</option>
            <option>US citizen</option>
            <option>US green card</option>
            <option>F1-OPT / CPT</option>
            <option>Other</option>
          </select>
        </Field>
      </div>

      <label className="mt-4 flex items-center gap-2 text-sm">
        <Checkbox checked={form.needsSponsorship}
          onCheckedChange={v => setForm({ ...form, needsSponsorship: !!v })} />
        I'll need visa sponsorship for some roles
      </label>

      <div className="mt-5">
        <Button onClick={save} disabled={saving}>
          {saving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
          {saved ? 'Saved ✓' : 'Save changes'}
        </Button>
      </div>
    </div>
  );
}

function PreferencesPanel({ prefs }: { prefs: Props['prefs'] }) {
  const [form, setForm] = useState(prefs ?? {
    targetTerms: [], regions: [], industries: [], blockedCompanies: [],
    matchThreshold: 70, digestTime: '07:00', digestTimezone: 'America/Toronto',
    digestWeekdaysOnly: false,
  });
  const [blockedInput, setBlockedInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await savePreferenceSettings(form);
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } finally { setSaving(false); }
  }

  return (
    <div className="space-y-4">
      <section className="rounded-xl border bg-card p-6">
        <h2 className="font-semibold">Matching</h2>
        <p className="text-xs text-muted-foreground">Jobs below your minimum score are hidden from the Finder by default.</p>
        <div className="mt-4">
          <label className="text-xs font-medium">
            Minimum match score: <span className="tabular-nums">{form.matchThreshold}</span>
          </label>
          <input type="range" min={0} max={100} step={5}
            value={form.matchThreshold}
            onChange={e => setForm({ ...form, matchThreshold: Number(e.target.value) })}
            className="mt-1.5 w-full accent-primary" />
        </div>
      </section>

      <section className="rounded-xl border bg-card p-6">
        <h2 className="font-semibold">Daily digest</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Send at">
            <Input type="time" value={form.digestTime}
              onChange={e => setForm({ ...form, digestTime: e.target.value })} />
          </Field>
          <Field label="Timezone">
            <select value={form.digestTimezone}
              onChange={e => setForm({ ...form, digestTimezone: e.target.value })}
              className="h-9 w-full rounded-md border bg-background px-3 text-sm">
              <option value="America/Toronto">America/Toronto</option>
              <option value="America/New_York">America/New_York</option>
              <option value="America/Chicago">America/Chicago</option>
              <option value="America/Denver">America/Denver</option>
              <option value="America/Los_Angeles">America/Los_Angeles</option>
              <option value="Europe/London">Europe/London</option>
            </select>
          </Field>
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm">
          <Checkbox checked={form.digestWeekdaysOnly}
            onCheckedChange={v => setForm({ ...form, digestWeekdaysOnly: !!v })} />
          Weekdays only
        </label>
      </section>

      <section className="rounded-xl border bg-card p-6">
        <h2 className="font-semibold">Blocked companies</h2>
        <p className="text-xs text-muted-foreground">Hidden from your Finder entirely.</p>
        <div className="mt-3 flex items-center gap-2">
          <Input value={blockedInput} onChange={e => setBlockedInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && blockedInput.trim()) {
                e.preventDefault();
                setForm({ ...form, blockedCompanies: [...form.blockedCompanies, blockedInput.trim()] });
                setBlockedInput('');
              }
            }}
            placeholder="e.g., Palantir" />
          <Button variant="outline" onClick={() => {
            if (!blockedInput.trim()) return;
            setForm({ ...form, blockedCompanies: [...form.blockedCompanies, blockedInput.trim()] });
            setBlockedInput('');
          }}>Add</Button>
        </div>
        {form.blockedCompanies.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {form.blockedCompanies.map((c, i) => (
              <Badge key={i} variant="secondary" className="cursor-pointer gap-1 pr-1"
                onClick={() => setForm({
                  ...form,
                  blockedCompanies: form.blockedCompanies.filter((_, idx) => idx !== i),
                })}>
                {c} <Trash2 className="h-2.5 w-2.5" />
              </Badge>
            ))}
          </div>
        )}
      </section>

      <Button onClick={save} disabled={saving}>
        {saving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
        {saved ? 'Saved ✓' : 'Save preferences'}
      </Button>
    </div>
  );
}

function IntegrationsPanel({ initialTokens }: { initialTokens: Props['tokens'] }) {
  const [tokens, setTokens] = useState(initialTokens);
  const [newToken, setNewToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isPending, startTransition] = useTransition();

  function mint() {
    startTransition(async () => {
      const result = await createExtensionToken('Browser extension');
      setNewToken(result.token);
      setTokens(prev => [{
        id: 'pending',
        label: 'Browser extension',
        lastUsedAt: null,
        createdAt: new Date().toISOString(),
      }, ...prev]);
    });
  }

  function revoke(id: string) {
    if (!confirm('Revoke this token? The extension will need to be reconnected.')) return;
    startTransition(async () => {
      await revokeExtensionToken(id);
      setTokens(prev => prev.filter(t => t.id !== id));
    });
  }

  async function copyToken() {
    if (!newToken) return;
    await navigator.clipboard.writeText(newToken);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="rounded-xl border bg-card p-6">
      <h2 className="font-semibold">Browser extension</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Install the Chrome extension, then paste a token into its Settings to connect.
      </p>

      {newToken && (
        <div className="mt-4 rounded-lg border border-primary/40 bg-primary/5 p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <AlertTriangle className="h-3.5 w-3.5" />
                This is shown once. Copy it now.
              </div>
              <code className="mt-2 block truncate rounded bg-background px-2 py-1 font-mono text-xs">
                {newToken}
              </code>
            </div>
            <Button onClick={copyToken} size="sm" variant="outline" className="gap-1.5">
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
        </div>
      )}

      <div className="mt-5">
        <Button onClick={mint} disabled={isPending} variant="outline" className="gap-1.5">
          <Key className="h-4 w-4" />
          {isPending ? 'Creating…' : 'Create new token'}
        </Button>
      </div>

      {tokens.length > 0 && (
        <ul className="mt-6 divide-y border-t">
          {tokens.map(t => (
            <li key={t.id} className="flex items-center justify-between py-3">
              <div className="min-w-0">
                <div className="text-sm font-medium">{t.label ?? 'Untitled token'}</div>
                <div className="text-xs text-muted-foreground">
                  {t.lastUsedAt
                    ? `Last used ${new Date(t.lastUsedAt).toLocaleDateString()}`
                    : 'Never used'}
                  {' · '}Created {new Date(t.createdAt).toLocaleDateString()}
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => revoke(t.id)}
                className={cn(
                  'gap-1.5 text-rose-600 hover:text-rose-700',
                  t.id === 'pending' && 'invisible',
                )}>
                <Trash2 className="h-3.5 w-3.5" /> Revoke
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function DataPanel() {
  return (
    <div className="space-y-4">
      <section className="rounded-xl border bg-card p-6">
        <h2 className="font-semibold">Export your data</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Download a JSON archive of your resumes, applications, and analytics.
        </p>
        <Button asChild variant="outline" className="mt-4">
          <a href="/api/data/export">Download export</a>
        </Button>
      </section>

      <section className="rounded-xl border border-rose-500/40 bg-rose-500/5 p-6">
        <h2 className="font-semibold text-rose-600 dark:text-rose-400">Delete account</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Permanently deletes everything. Cannot be undone.
        </p>
        <Button variant="destructive" className="mt-4">Delete account…</Button>
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
