import {
  pgTable, uuid, text, timestamp, boolean, integer, numeric,
  jsonb, date, pgEnum, unique, index, vector,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

export const applicationStatus = pgEnum('application_status', [
  'saved', 'considering', 'tailoring', 'ready', 'applied',
  'oa', 'phone_screen', 'technical', 'final', 'offer',
  'rejected', 'ghosted', 'archived',
]);

export const employmentType = pgEnum('employment_type', [
  'intern', 'coop', 'newgrad', 'fulltime', 'parttime', 'contract',
]);

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  clerkId: text('clerk_id').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name'),
  phone: text('phone'),
  linkedinUrl: text('linkedin_url'),
  githubUrl: text('github_url'),
  portfolioUrl: text('portfolio_url'),
  university: text('university'),
  degree: text('degree'),
  graduationDate: date('graduation_date'),
  gpa: numeric('gpa', { precision: 3, scale: 2 }),
  workAuth: text('work_auth'),
  needsSponsorship: boolean('needs_sponsorship').default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const resumes = pgTable('resumes', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  roleFamily: text('role_family'), // swe | data | product | analyst
  isDefault: boolean('is_default').default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const resumeVersions = pgTable('resume_versions', {
  id: uuid('id').defaultRandom().primaryKey(),
  resumeId: uuid('resume_id').notNull().references(() => resumes.id, { onDelete: 'cascade' }),
  versionLabel: text('version_label'),
  fileKey: text('file_key'),
  fileType: text('file_type'),
  parsedJson: jsonb('parsed_json'),
  rawText: text('raw_text'),
  embedding: vector('embedding', { dimensions: 768 }),
  tailoredFrom: uuid('tailored_from'),
  tailoredForJobId: uuid('tailored_for_job_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const jobSources = pgTable('job_sources', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  type: text('type').notNull(), // github_list | greenhouse | lever | ashby | rss | manual
  config: jsonb('config').notNull(),
  isActive: boolean('is_active').default(true),
  lastRunAt: timestamp('last_run_at', { withTimezone: true }),
  lastRunOk: boolean('last_run_ok'),
});

export const jobs = pgTable('jobs', {
  id: uuid('id').defaultRandom().primaryKey(),
  sourceId: uuid('source_id').references(() => jobSources.id),
  externalId: text('external_id'),
  postingHash: text('posting_hash').notNull(),
  company: text('company').notNull(),
  title: text('title').notNull(),
  location: text('location'),
  remoteType: text('remote_type'),
  employmentType: employmentType('employment_type'),
  term: text('term'),
  salaryMin: integer('salary_min'),
  salaryMax: integer('salary_max'),
  currency: text('currency').default('USD'),
  sponsorship: text('sponsorship'),
  description: text('description'),
  requirements: text('requirements'),
  applyUrl: text('apply_url').notNull(),
  easyApply: boolean('easy_apply').default(false),
  postedAt: timestamp('posted_at', { withTimezone: true }),
  updatedAtSrc: timestamp('updated_at_src', { withTimezone: true }),
  closesAt: timestamp('closes_at', { withTimezone: true }),
  isActive: boolean('is_active').default(true),
  embedding: vector('embedding', { dimensions: 768 }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  postingHashUnique: unique().on(t.postingHash),
  postedAtIdx: index('jobs_posted_at_idx').on(t.postedAt),
  embeddingIdx: index('jobs_embedding_idx').using('hnsw', t.embedding.op('vector_cosine_ops')),
}));

export const applications = pgTable('applications', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  jobId: uuid('job_id').notNull().references(() => jobs.id),
  status: applicationStatus('status').notNull().default('saved'),
  resumeVersionId: uuid('resume_version_id').references(() => resumeVersions.id),
  coverLetterId: uuid('cover_letter_id'),
  matchScore: integer('match_score'),
  notes: text('notes'),
  appliedAt: timestamp('applied_at', { withTimezone: true }),
  statusUpdatedAt: timestamp('status_updated_at', { withTimezone: true }).defaultNow(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  userJobUnique: unique().on(t.userId, t.jobId),
}));

export const applicationEvents = pgTable('application_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  applicationId: uuid('application_id').notNull().references(() => applications.id, { onDelete: 'cascade' }),
  fromStatus: text('from_status'),
  toStatus: text('to_status'),
  note: text('note'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const matchAnalyses = pgTable('match_analyses', {
  id: uuid('id').defaultRandom().primaryKey(),
  resumeVersionId: uuid('resume_version_id').notNull().references(() => resumeVersions.id, { onDelete: 'cascade' }),
  jobId: uuid('job_id').notNull().references(() => jobs.id, { onDelete: 'cascade' }),
  score: integer('score').notNull(),
  reasoning: text('reasoning'),
  keywordGaps: jsonb('keyword_gaps'), // { present, missing, weak }
  bulletRewrites: jsonb('bullet_rewrites'),
  computedAt: timestamp('computed_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  pairUnique: unique().on(t.resumeVersionId, t.jobId),
}));

export const coverLetters = pgTable('cover_letters', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  jobId: uuid('job_id').references(() => jobs.id),
  title: text('title'),
  body: text('body').notNull(),
  isTemplate: boolean('is_template').default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const savedAnswers = pgTable('saved_answers', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  question: text('question').notNull(),
  answer: text('answer').notNull(),
  tags: text('tags').array(),
  useCount: integer('use_count').default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const recruiterContacts = pgTable('recruiter_contacts', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  company: text('company'),
  name: text('name'),
  role: text('role'),
  email: text('email'),
  linkedinUrl: text('linkedin_url'),
  notes: text('notes'),
  lastContact: timestamp('last_contact', { withTimezone: true }),
});

export const reminders = pgTable('reminders', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  applicationId: uuid('application_id').references(() => applications.id, { onDelete: 'cascade' }),
  kind: text('kind'),
  dueAt: timestamp('due_at', { withTimezone: true }).notNull(),
  message: text('message'),
  done: boolean('done').default(false),
});

export const preferences = pgTable('preferences', {
  userId: uuid('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  targetTitles: text('target_titles').array(),
  targetTerms: text('target_terms').array(),
  regions: text('regions').array(),
  remotePref: text('remote_pref').array(),
  salaryMin: integer('salary_min'),
  industries: text('industries').array(),
  seniority: text('seniority').array(),
  blockedCompanies: text('blocked_companies').array(),
  preferredResumeByFamily: jsonb('preferred_resume_by_family'),
  digestTime: text('digest_time').default('07:00'),
  digestTimezone: text('digest_timezone').default('America/Toronto'),
  digestWeekdaysOnly: boolean('digest_weekdays_only').default(false),
  matchThreshold: integer('match_threshold').default(70),
});

export const analyticsEvents = pgTable('analytics_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id),
  eventType: text('event_type').notNull(),
  properties: jsonb('properties'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  userCreatedIdx: index('analytics_user_created_idx').on(t.userId, t.createdAt),
}));

// Relations
export const usersRelations = relations(users, ({ many, one }) => ({
  resumes: many(resumes),
  applications: many(applications),
  preferences: one(preferences),
}));

export const applicationsRelations = relations(applications, ({ one, many }) => ({
  user: one(users, { fields: [applications.userId], references: [users.id] }),
  job: one(jobs, { fields: [applications.jobId], references: [jobs.id] }),
  resumeVersion: one(resumeVersions, {
    fields: [applications.resumeVersionId],
    references: [resumeVersions.id],
  }),
  events: many(applicationEvents),
}));

export const jobsRelations = relations(jobs, ({ one, many }) => ({
  source: one(jobSources, { fields: [jobs.sourceId], references: [jobSources.id] }),
  applications: many(applications),
}));
