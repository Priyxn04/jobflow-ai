import {
  Html, Head, Body, Container, Section, Row, Column,
  Heading, Text, Link, Button, Hr, Preview,
} from '@react-email/components';

interface DigestJob {
  id: string;
  company: string;
  title: string;
  location: string | null;
  term: string | null;
  matchScore: number;
  postedAt: Date | null;
  reason: string;
}

interface DigestReminder {
  message: string;
  applicationId: string | null;
  kind: string;
}

export interface DailyDigestProps {
  firstName: string;
  appUrl: string;
  unsubscribeUrl: string;
  topMatches: DigestJob[];
  closingSoon: DigestJob[];
  reminders: DigestReminder[];
  weeklyApplicationCount: number;
  weeklyGoal: number;
}

export function DailyDigest({
  firstName,
  appUrl,
  unsubscribeUrl,
  topMatches,
  closingSoon,
  reminders,
  weeklyApplicationCount,
  weeklyGoal,
}: DailyDigestProps) {
  const hasTop = topMatches.length > 0;
  const hasClosing = closingSoon.length > 0;
  const hasReminders = reminders.length > 0;

  const preview = hasTop
    ? `${topMatches.length} new matches • ${weeklyApplicationCount}/${weeklyGoal} apps this week`
    : `${weeklyApplicationCount}/${weeklyGoal} applications this week`;

  return (
    <Html>
      <Head />
      <Preview>{preview}</Preview>
      <Body style={body}>
        <Container style={container}>
          <Section style={header}>
            <Heading as="h1" style={h1}>JobFlow Daily</Heading>
            <Text style={headerMeta}>
              {new Date().toLocaleDateString('en-US', {
                weekday: 'long', month: 'short', day: 'numeric',
              })}
            </Text>
          </Section>

          <Section style={greeting}>
            <Text style={greetingText}>
              Good morning, {firstName}. Here's what's worth your attention today.
            </Text>
          </Section>

          {/* Progress strip */}
          <Section style={progressBox}>
            <Row>
              <Column>
                <Text style={progressLabel}>This week</Text>
                <Text style={progressValue}>
                  {weeklyApplicationCount}
                  <span style={progressGoal}>/{weeklyGoal} apps</span>
                </Text>
              </Column>
              <Column align="right">
                <div style={{
                  ...progressBar,
                  width: `${Math.min(100, (weeklyApplicationCount / weeklyGoal) * 100)}%`,
                }} />
              </Column>
            </Row>
          </Section>

          {/* Top matches */}
          {hasTop && (
            <Section style={sectionBlock}>
              <Heading as="h2" style={h2}>
                Top matches <span style={count}>({topMatches.length})</span>
              </Heading>
              {topMatches.map(j => (
                <JobRow key={j.id} job={j} appUrl={appUrl} />
              ))}
            </Section>
          )}

          {/* Closing soon */}
          {hasClosing && (
            <Section style={sectionBlock}>
              <Heading as="h2" style={h2}>⏰ Closing soon</Heading>
              {closingSoon.map(j => (
                <JobRow key={j.id} job={j} appUrl={appUrl} />
              ))}
            </Section>
          )}

          {/* Reminders */}
          {hasReminders && (
            <Section style={sectionBlock}>
              <Heading as="h2" style={h2}>🔔 Reminders</Heading>
              {reminders.map((r, i) => (
                <Text key={i} style={reminderText}>• {r.message}</Text>
              ))}
            </Section>
          )}

          {!hasTop && !hasClosing && (
            <Section style={emptyBlock}>
              <Text style={emptyText}>
                No new top matches today, but the feed refreshes every 2 hours.
                Check back this evening or adjust your preferences.
              </Text>
            </Section>
          )}

          {/* CTA */}
          <Section style={ctaBlock}>
            <Button href={`${appUrl}/app`} style={ctaButton}>
              Open JobFlow
            </Button>
          </Section>

          <Hr style={hr} />

          <Section>
            <Text style={footer}>
              You're receiving this because you opted into JobFlow daily digests.{' '}
              <Link href={unsubscribeUrl} style={footerLink}>Unsubscribe</Link> or{' '}
              <Link href={`${appUrl}/app/settings`} style={footerLink}>change preferences</Link>.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

function JobRow({ job, appUrl }: { job: DigestJob; appUrl: string }) {
  const tone =
    job.matchScore >= 85 ? '#10b981' :
    job.matchScore >= 70 ? '#0ea5e9' :
    '#f59e0b';

  const ageLabel = job.postedAt ? formatAge(job.postedAt) : '';

  return (
    <Section style={jobRow}>
      <Row>
        <Column style={{ width: 52 }}>
          <div style={{ ...scoreCircle, borderColor: tone, color: tone }}>
            {job.matchScore}
          </div>
        </Column>
        <Column>
          <Text style={jobCompany}>{job.company}</Text>
          <Link href={`${appUrl}/app/jobs/${job.id}`} style={jobTitle}>
            {job.title}
          </Link>
          <Text style={jobMeta}>
            {[job.location, job.term, ageLabel].filter(Boolean).join(' · ')}
          </Text>
          <Text style={jobReason}>{job.reason}</Text>
        </Column>
      </Row>
    </Section>
  );
}

function formatAge(date: Date): string {
  const hours = (Date.now() - date.getTime()) / 3_600_000;
  if (hours < 24) return `${Math.max(1, Math.floor(hours))}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

// ——— styles (inline for email client compatibility) ———
const body = { backgroundColor: '#f7f7f8', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' };
const container = { maxWidth: 560, margin: '0 auto', padding: '32px 16px', backgroundColor: '#ffffff' };
const header = { borderBottom: '1px solid #e5e7eb', paddingBottom: 16, marginBottom: 24 };
const h1 = { margin: 0, fontSize: 20, fontWeight: 600, color: '#0f172a' };
const headerMeta = { margin: '4px 0 0', fontSize: 13, color: '#64748b' };
const greeting = { marginBottom: 16 };
const greetingText = { margin: 0, fontSize: 15, color: '#334155', lineHeight: '22px' };
const progressBox = { backgroundColor: '#f1f5f9', borderRadius: 8, padding: 16, marginBottom: 24 };
const progressLabel = { margin: 0, fontSize: 11, fontWeight: 600, textTransform: 'uppercase' as const, letterSpacing: 0.5, color: '#64748b' };
const progressValue = { margin: '4px 0 0', fontSize: 22, fontWeight: 600, color: '#0f172a' };
const progressGoal = { fontSize: 14, fontWeight: 400, color: '#94a3b8', marginLeft: 4 };
const progressBar = { height: 6, backgroundColor: '#0ea5e9', borderRadius: 3, marginTop: 14 };
const sectionBlock = { marginBottom: 24 };
const h2 = { margin: '0 0 12px', fontSize: 15, fontWeight: 600, color: '#0f172a' };
const count = { color: '#94a3b8', fontWeight: 400 };
const jobRow = { paddingBottom: 16, borderBottom: '1px solid #f1f5f9', marginBottom: 12 };
const scoreCircle = { width: 40, height: 40, borderRadius: '50%', border: '2.5px solid', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: 13 };
const jobCompany = { margin: 0, fontSize: 12, color: '#64748b', fontWeight: 500 };
const jobTitle = { display: 'block', fontSize: 15, fontWeight: 600, color: '#0f172a', textDecoration: 'none', marginTop: 2 };
const jobMeta = { margin: '4px 0 0', fontSize: 12, color: '#94a3b8' };
const jobReason = { margin: '6px 0 0', fontSize: 13, color: '#475569', lineHeight: '18px' };
const reminderText = { margin: '6px 0', fontSize: 13, color: '#475569' };
const emptyBlock = { padding: 24, backgroundColor: '#f8fafc', borderRadius: 8, marginBottom: 24, textAlign: 'center' as const };
const emptyText = { margin: 0, fontSize: 14, color: '#64748b', lineHeight: '20px' };
const ctaBlock = { textAlign: 'center' as const, marginTop: 24, marginBottom: 16 };
const ctaButton = { backgroundColor: '#0f172a', color: '#ffffff', padding: '12px 24px', borderRadius: 8, fontSize: 14, fontWeight: 600, textDecoration: 'none', display: 'inline-block' };
const hr = { borderColor: '#e5e7eb', margin: '24px 0 16px' };
const footer = { margin: 0, fontSize: 12, color: '#94a3b8', lineHeight: '18px' };
const footerLink = { color: '#64748b', textDecoration: 'underline' };

export default DailyDigest;
