/**
 * Additional schema for the extension auth system.
 * Tokens are random secrets the user copies from Settings → Integrations.
 * They scope to a specific user and can be revoked individually.
 *
 * Append this to apps/web/lib/db/schema.ts
 */
import {
  pgTable, uuid, text, timestamp, boolean,
} from 'drizzle-orm/pg-core';
import { users } from '../db/schema';

export const extensionTokens = pgTable('extension_tokens', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(), // sha256 of the token
  label: text('label'), // "Chrome on MacBook"
  lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
