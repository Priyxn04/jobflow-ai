import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { serve as inngestServe } from 'inngest/hono';
import { inngest } from './inngest/client';
import { ingestJobs, scoreNewJobsForUser } from './inngest/functions/ingest-jobs';
import { scheduleDailyDigests, sendDailyDigest } from './inngest/functions/send-daily-digest';

const app = new Hono();

app.get('/', (c) => c.json({ ok: true, service: 'jobflow-worker' }));
app.get('/health', (c) => c.json({ ok: true }));

app.on(
  ['GET', 'POST', 'PUT'],
  '/api/inngest',
  inngestServe({
    client: inngest,
    functions: [ingestJobs, scoreNewJobsForUser, scheduleDailyDigests, sendDailyDigest],
  }),
);

const port = Number(process.env.PORT ?? 8080);
serve({ fetch: app.fetch, port });
console.log(`✅ Worker listening on :${port}`);
