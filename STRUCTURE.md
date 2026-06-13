# JobFlow AI — Project Structure

```
jobflow-ai/
├── apps/
│   ├── web/                       # Next.js 15 app
│   │   ├── app/
│   │   │   ├── (marketing)/
│   │   │   │   └── page.tsx       # Landing
│   │   │   ├── (auth)/
│   │   │   │   ├── sign-in/
│   │   │   │   └── sign-up/
│   │   │   ├── onboard/
│   │   │   │   └── page.tsx
│   │   │   ├── app/               # Authed app shell
│   │   │   │   ├── layout.tsx
│   │   │   │   ├── page.tsx       # Dashboard
│   │   │   │   ├── jobs/
│   │   │   │   │   ├── page.tsx
│   │   │   │   │   └── [id]/page.tsx
│   │   │   │   ├── resumes/
│   │   │   │   │   ├── page.tsx
│   │   │   │   │   └── [id]/page.tsx
│   │   │   │   ├── apply/[applicationId]/page.tsx
│   │   │   │   ├── tracker/page.tsx
│   │   │   │   ├── analytics/page.tsx
│   │   │   │   └── settings/page.tsx
│   │   │   ├── api/
│   │   │   │   ├── resumes/upload/route.ts
│   │   │   │   ├── match/route.ts
│   │   │   │   ├── tailor/route.ts
│   │   │   │   ├── cover-letter/route.ts
│   │   │   │   └── inngest/route.ts
│   │   │   └── layout.tsx
│   │   ├── components/
│   │   │   ├── ui/                # shadcn primitives
│   │   │   ├── jobs/
│   │   │   │   ├── JobCard.tsx
│   │   │   │   ├── JobFilters.tsx
│   │   │   │   └── MatchRing.tsx
│   │   │   ├── resumes/
│   │   │   │   ├── ResumeEditor.tsx
│   │   │   │   └── BulletDiff.tsx
│   │   │   ├── tracker/
│   │   │   │   ├── KanbanBoard.tsx
│   │   │   │   └── ApplicationCard.tsx
│   │   │   └── shared/
│   │   │       ├── CommandPalette.tsx
│   │   │       └── FreshnessBadge.tsx
│   │   ├── lib/
│   │   │   ├── db/
│   │   │   │   ├── schema.ts
│   │   │   │   ├── client.ts
│   │   │   │   └── queries/
│   │   │   ├── ai/
│   │   │   │   ├── client.ts
│   │   │   │   ├── prompts/
│   │   │   │   │   ├── parse-resume.ts
│   │   │   │   │   ├── match-job.ts
│   │   │   │   │   ├── rewrite-bullets.ts
│   │   │   │   │   └── cover-letter.ts
│   │   │   │   └── schemas.ts      # Zod schemas for structured output
│   │   │   ├── ingestion/
│   │   │   │   ├── adapters/
│   │   │   │   │   ├── github-list.ts
│   │   │   │   │   ├── greenhouse.ts
│   │   │   │   │   ├── lever.ts
│   │   │   │   │   └── ashby.ts
│   │   │   │   └── normalize.ts
│   │   │   ├── storage/r2.ts
│   │   │   ├── auth.ts
│   │   │   └── utils.ts
│   │   ├── drizzle/                # migrations
│   │   ├── tailwind.config.ts
│   │   ├── drizzle.config.ts
│   │   ├── next.config.ts
│   │   └── package.json
│   │
│   └── worker/                     # Railway service for heavy jobs
│       ├── src/
│       │   ├── inngest/
│       │   │   ├── client.ts
│       │   │   └── functions/
│       │   │       ├── ingest-jobs.ts
│       │   │       ├── parse-resume.ts
│       │   │       ├── score-jobs-for-user.ts
│       │   │       └── send-daily-digest.ts
│       │   ├── emails/
│       │   │   └── DailyDigest.tsx
│       │   └── index.ts
│       └── package.json
│
├── packages/
│   ├── shared/                     # Types shared between web + worker
│   │   └── src/types.ts
│   └── extension/                  # Phase 2: browser extension
│
├── turbo.json
├── pnpm-workspace.yaml
└── README.md
```
