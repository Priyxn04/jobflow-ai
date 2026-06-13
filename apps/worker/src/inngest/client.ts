import { Inngest } from 'inngest';

export const inngest = new Inngest({
  id: 'jobflow-ai',
  eventKey: process.env.INNGEST_EVENT_KEY,
});

/**
 * Typed event catalog — every emitted event should be declared here.
 * Keeps producers and consumers aligned without round-tripping through strings.
 */
export type JobflowEvents = {
  'user/scoring.requested': {
    data: { userId: string; resumeVersionId: string };
  };
  'digest/user.send': {
    data: { userId: string; email: string; firstName: string };
  };
  'application/status.changed': {
    data: { userId: string; applicationId: string; fromStatus: string; toStatus: string };
  };
};
