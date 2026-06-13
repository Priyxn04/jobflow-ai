# JobFlow AI

AI-powered job application command center for university students and early-career applicants. Find fresh openings, match them to your resume, tailor every application in minutes, and track every touchpoint from Saved to Offer.

---

## Quickstart

Prerequisites: Node 20+, pnpm 9+, a Neon Postgres project, a Clerk project, a Cloudflare R2 bucket, and API keys for Anthropic + OpenAI.

```bash
# 1. Install
pnpm install

# 2. Set up environment
cp apps/web/.env.example apps/web/.env.local
# Fill in DATABASE_URL, Clerk keys, R2 creds, ANTHROPIC_API_KEY, OPENAI_API_KEY, RESEND_API_KEY

# 3. Provision the database
cd apps/web
pnpm db:generate   # generate SQL migrations from schema.ts
pnpm db:migrate    # apply migrations to Neon
pnpm db:seed       # (optional) add a demo user + seed job source

# 4. Run everything
pnpm dev                           # Next.js on :3000
pnpm --filter worker dev           # background worker (separate terminal)
pnpm dlx inngest-cli dev           # Inngest dev server (third terminal)
```

Open http://localhost:3000 → sign up → complete onboarding → upload a resume → your first matches appear within seconds of ingestion completing.

---

## What you get

| Surface | Path | Purpose |
|---|---|---|
| Landing | `/` | Hero + feature grid + CTA |
| Onboarding | `/onboard` | 4-step wizard, skippable |
| Dashboard | `/app` | Act Today + metrics + reminders |
| Job Finder | `/app/jobs` | Ranked discovery with filters |
| Job Detail | `/app/jobs/[id]` | Match analysis + tailor + apply |
| Tailor Workspace | `/app/tailor/[jobId]` | Bullet-level diff with accept/reject |
| Tracker | `/app/tracker` | Kanban with 13 statuses |
| Resume Lab | `/app/resumes` | Versions, parsed data, PDF export |
| Cover Letters | `/app/cover-letters` | Library + generator |
| Analytics | `/app/analytics` | Funnel + response rate |
| Settings | `/app/settings` | Profile, prefs, integrations |

---

## Architecture at a glance

```
Next.js (Vercel) ──── Neon Postgres + pgvector
      │                    │
      ├── Clerk auth       │
      ├── R2 file storage  │
      ├── Claude + OpenAI (via Vercel AI SDK)
      │                    │
      └── Inngest ─── Worker (Railway) ─── Resend (email)
            │
            └── 2h job ingestion · per-user scoring · daily digest
```

### Tech choices, short version

- **Next.js 15 App Router** — RSC for fast authed dashboards, Server Actions for all CRUD
- **Drizzle + Neon** — typed schema, branchable dev DBs
- **Clerk** — social login, session management, no auth code to maintain
- **Inngest** — cron + fan-out + retries, declarative and typed
- **Vercel AI SDK** — one interface over Claude + OpenAI, structured output via Zod
- **pgvector** — resume/job embeddings without a separate vector DB bill
- **R2** — S3-compatible, zero egress, cheap for PDF blobs
- **React PDF** — ATS-friendly resume export without a headless browser

---

## The AI architecture

Every AI call is a `generateStructured` call against a Zod schema in `lib/ai/schemas.ts`. Prompts live in `lib/ai/prompts/index.ts` as typed template functions. Every call is logged to `analytics_events` with tokens, latency, and success flag — cost observability from day one.

### The anti-fabrication rule

The single most important rule in this codebase lives in `REWRITE_BULLETS_SYSTEM`:

> Never invent facts, metrics, technologies, team sizes, or outcomes not present in the original bullet.

Every rewrite carries a `fabricationRisk` boolean and `confidence` level. Before shipping, add a post-generation validator that regex-scans new bullets for numbers and tech names not present in the original and auto-flips `fabricationRisk: true`. This is belt-and-suspenders on the one thing that will destroy user trust.

---

## Operations

### Job ingestion

Runs every 2 hours via Inngest cron. Adapters in `lib/ingestion/adapters.ts`:
- `github_list` — SimplifyJobs, Pitt CSC internship JSONs
- `greenhouse` — any company's `boards-api.greenhouse.io` feed
- `lever` / `ashby` — similar pattern, adapter stubs in place

Add a new source by implementing the `JobAdapter` interface and registering it in `ADAPTERS` inside `worker/src/inngest/functions/ingest-jobs.ts`.

### Daily digest

Hourly cron checks which users' `digest_time` matches the current hour in their timezone, fans out a per-user send event, and Resend delivers the `DailyDigest` React Email template. Only surfaces jobs the user hasn't already tracked.

### Browser extension

MV3 extension in `packages/extension`:
- Content script extracts from Greenhouse, Lever, Ashby, LinkedIn, Indeed, Workday + generic fallback
- Background worker talks to `/api/extension/save-job` with a Bearer token
- Tokens are `jft_*` random secrets minted from Settings → Integrations, hashed in DB

Install locally: `chrome://extensions` → Load unpacked → point at `packages/extension/` after `pnpm --filter extension build`.

---

## What's NOT built (honest roadmap)

**Phase 2 (weeks 7–14):**
- Resume Lab page (upload list + parsed editor view)
- Cover Letter library page
- Analytics dashboard with Recharts
- Saved Answers library
- Easy Apply Prep Packet view
- Calendar view for tracker
- Settings → Integrations UI for extension tokens
- Seed script

**Phase 3 (weeks 15+):**
- Full autofill in the extension for Workday/Greenhouse
- Interview prep generator from JD
- Recruiter outreach templates with response tracking
- Peer benchmarking ("students with your profile got X% responses at this company")
- Handshake integration
- Mobile app

**Out of scope forever:**
- Scraping behind LinkedIn auth
- Auto-submitting Workday applications
- Generating fabricated resume content

---

## Conventions

- Server Actions for all mutations — no separate API routes unless webhook-shaped
- `lib/<domain>/service.ts` for business logic — routes and actions are thin
- Every mutation emits an `analytics_events` row
- Every AI call is structured output + logged
- Optimistic UI with `useOptimistic` wherever a mutation should feel instant
- Dark mode is the default — we build for students at 2am

---

## License

Proprietary. Hello, Anthropic — if you're reading this as an Arkin prospect 👋.
