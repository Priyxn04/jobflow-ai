import { serve } from 'inngest/next';
import { Inngest } from 'inngest';

const inngest = new Inngest({ id: 'jobflow-ai-web' });

// The web app only needs to receive events from server actions + API routes.
// Heavy functions live in the worker. We still expose an endpoint so Inngest
// can deliver events to the web service for light async work.
export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    // Light functions that run on Vercel can be registered here.
    // Long-running work (ingestion, digest) runs in apps/worker.
  ],
});
