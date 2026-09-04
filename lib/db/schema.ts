import {
  pgTable, uuid, text, integer, boolean, jsonb,
  timestamp, date, uniqueIndex, index, serial,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// ─── Members ────────────────────────────────────────────────────────────────
// One row per user, in signup order. `seq` drives the launch promo tiers
// (first N users free, next M discounted).

export const members = pgTable('members', {
  clerkUserId: text('clerk_user_id').primaryKey(),
  seq:         serial('seq').notNull(),
  joinedAt:    timestamp('joined_at', { withTimezone: true }).default(sql`now()`),
});

// ─── Workspaces ───────────────────────────────────────────────────────────────

export const workspaces = pgTable('workspaces', {
  id:          uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  clerkUserId: text('clerk_user_id').notNull(),
  name:        text('name').notNull(),
  stage:       text('stage'),                  // 'pre-seed' | 'seed' | 'series-a'
  sendDay:     integer('send_day').default(5), // day of month to send update
  timezone:    text('timezone').default('Asia/Kolkata'),
  voiceSample: text('voice_sample'),           // pasted past update for style reference
  createdAt:   timestamp('created_at', { withTimezone: true }).default(sql`now()`),
}, (t) => [
  index('workspaces_clerk_user_id_idx').on(t.clerkUserId),
]);

// ─── Subscriptions ────────────────────────────────────────────────────────────

export const subscriptions = pgTable('subscriptions', {
  id:                 uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  clerkUserId:        text('clerk_user_id').notNull().unique(),
  dodoCustomerId:     text('dodo_customer_id'),
  dodoSubscriptionId: text('dodo_subscription_id').unique(),
  status:             text('status').notNull().default('none'),
  // 'none' | 'trialing' | 'active' | 'past_due' | 'cancelled' | 'expired'
  plan:               text('plan'),            // 'solo' | 'pro'
  currentPeriodEnd:   timestamp('current_period_end', { withTimezone: true }),
  cancelAtPeriodEnd:  boolean('cancel_at_period_end').default(false),
  startedAt:          timestamp('started_at', { withTimezone: true }), // first activation
  updatedAt:          timestamp('updated_at', { withTimezone: true }).default(sql`now()`),
});

// ─── Integrations ─────────────────────────────────────────────────────────────

export const integrations = pgTable('integrations', {
  id:               uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  workspaceId:      uuid('workspace_id').notNull().references(() => workspaces.id, { onDelete: 'cascade' }),
  provider:         text('provider').notNull(), // 'stripe' | 'ga4' | 'manual'
  accessTokenEnc:   text('access_token_enc'),   // AES-256-GCM encrypted
  refreshTokenEnc:  text('refresh_token_enc'),
  externalAccount:  text('external_account'),
  status:           text('status').default('active'), // 'active' | 'needs_reauth' | 'revoked'
  lastSyncedAt:     timestamp('last_synced_at', { withTimezone: true }),
  createdAt:        timestamp('created_at', { withTimezone: true }).default(sql`now()`),
});

// ─── Metric Snapshots ─────────────────────────────────────────────────────────

export const metricSnapshots = pgTable('metric_snapshots', {
  id:          uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  workspaceId: uuid('workspace_id').notNull().references(() => workspaces.id, { onDelete: 'cascade' }),
  period:      date('period').notNull(),        // first day of the month, e.g. '2026-10-01'
  metrics:     jsonb('metrics').notNull(),      // { mrr: 12400, users: 850, ... }
  source:      text('source'),                  // 'stripe' | 'ga4' | 'manual'
  createdAt:   timestamp('created_at', { withTimezone: true }).default(sql`now()`),
}, (t) => [
  uniqueIndex('metric_snapshots_workspace_period_source_idx').on(t.workspaceId, t.period, t.source),
]);

// ─── Updates ──────────────────────────────────────────────────────────────────

export const updates = pgTable('updates', {
  id:             uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  workspaceId:    uuid('workspace_id').notNull().references(() => workspaces.id, { onDelete: 'cascade' }),
  period:         date('period').notNull(),
  status:         text('status').default('draft'), // 'draft' | 'sent'
  subject:        text('subject'),
  bodyHtml:       text('body_html'),
  bodyJson:       jsonb('body_json'),               // Tiptap document
  founderInputs:  jsonb('founder_inputs'),           // { wins, challenges, asks }
  generatedAt:    timestamp('generated_at', { withTimezone: true }),
  sentAt:         timestamp('sent_at', { withTimezone: true }),
});

// ─── Recipients ───────────────────────────────────────────────────────────────

export const recipients = pgTable('recipients', {
  id:           uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  workspaceId:  uuid('workspace_id').notNull().references(() => workspaces.id, { onDelete: 'cascade' }),
  email:        text('email').notNull(),
  name:         text('name'),
  unsubscribed: boolean('unsubscribed').default(false),
}, (t) => [
  uniqueIndex('recipients_workspace_email_idx').on(t.workspaceId, t.email),
]);

// ─── Deliveries ───────────────────────────────────────────────────────────────

export const deliveries = pgTable('deliveries', {
  id:          uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  updateId:    uuid('update_id').notNull().references(() => updates.id, { onDelete: 'cascade' }),
  recipientId: uuid('recipient_id').notNull().references(() => recipients.id, { onDelete: 'cascade' }),
  resendId:    text('resend_id'),
  openedAt:    timestamp('opened_at', { withTimezone: true }),
  bounced:     boolean('bounced').default(false),
});

// ─── Webhook idempotency ───────────────────────────────────────────────────────

export const processedWebhooks = pgTable('processed_webhooks', {
  eventId:     text('event_id').primaryKey(),
  provider:    text('provider').notNull(),
  processedAt: timestamp('processed_at', { withTimezone: true }).default(sql`now()`),
});
