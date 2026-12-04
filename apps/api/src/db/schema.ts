import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  date,
  integer,
  primaryKey,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

export const genderEnum = pgEnum('gender', ['man', 'woman', 'nonbinary']);
export const userStatusEnum = pgEnum('user_status', ['active', 'suspended']);
export const userRoleEnum = pgEnum('user_role', ['user', 'admin']);
export const moderationStatusEnum = pgEnum('moderation_status', ['pending', 'approved', 'rejected']);

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
};

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  xUserId: text('x_user_id').notNull().unique(),
  xUsername: text('x_username').notNull(),
  xName: text('x_name').notNull(),
  xProfileImageUrl: text('x_profile_image_url'),
  birthdate: date('birthdate'),
  gender: genderEnum('gender'),
  interestedIn: genderEnum('interested_in')
    .array()
    .notNull()
    .default(sql`'{}'::gender[]`),
  bio: text('bio'),
  lat: numeric('lat', { precision: 5, scale: 2, mode: 'number' }),
  lng: numeric('lng', { precision: 5, scale: 2, mode: 'number' }),
  city: text('city'),
  maxDistanceKm: integer('max_distance_km').notNull().default(50),
  ageMin: integer('age_min').notNull().default(18),
  ageMax: integer('age_max').notNull().default(99),
  elo: integer('elo').notNull().default(1000),
  eloPublic: boolean('elo_public').notNull().default(false),
  verifiedAt: timestamp('verified_at', { withTimezone: true }),
  lastActiveAt: timestamp('last_active_at', { withTimezone: true }).notNull().defaultNow(),
  status: userStatusEnum('status').notNull().default('active'),
  role: userRoleEnum('role').notNull().default('user'),
  ...timestamps,
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const sessions = pgTable('sessions', {
  id: text('id').primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  ...timestamps,
});

export const photos = pgTable(
  'photos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    storageKey: text('storage_key').notNull(),
    position: integer('position').notNull(),
    moderationStatus: moderationStatusEnum('moderation_status').notNull().default('pending'),
    /** Set when a selfie matched this photo. The profile is verified while at least one approved photo has it. */
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [unique('photos_user_position_unique').on(t.userId, t.position)],
);

export const swipeDirectionEnum = pgEnum('swipe_direction', ['like', 'pass']);

export const swipes = pgTable(
  'swipes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    swiperId: uuid('swiper_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    swipedId: uuid('swiped_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    direction: swipeDirectionEnum('direction').notNull(),
    ...timestamps,
  },
  (t) => [
    unique('swipes_pair_unique').on(t.swiperId, t.swipedId),
    index('swipes_swiped_direction_idx').on(t.swipedId, t.direction),
  ],
);

/** A match between two users. The pair is always stored ordered: userAId < userBId. */
export const matches = pgTable(
  'matches',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userAId: uuid('user_a_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    userBId: uuid('user_b_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    ...timestamps,
    unmatchedAt: timestamp('unmatched_at', { withTimezone: true }),
  },
  (t) => [unique('matches_pair_unique').on(t.userAId, t.userBId)],
);

export const eloReasonEnum = pgEnum('elo_reason', ['like_received', 'pass_received']);

/** Elo changes. Never stores who caused them, only their elo at that moment. */
export const eloEvents = pgTable(
  'elo_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    delta: integer('delta').notNull(),
    eloAfter: integer('elo_after').notNull(),
    reason: eloReasonEnum('reason').notNull(),
    counterpartElo: integer('counterpart_elo').notNull(),
    ...timestamps,
  },
  (t) => [index('elo_events_user_created_idx').on(t.userId, t.createdAt)],
);

export const roastEvents = pgTable(
  'roast_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    roastId: text('roast_id').notNull(),
    shownAt: timestamp('shown_at', { withTimezone: true }).notNull().defaultNow(),
    shared: boolean('shared').notNull().default(false),
  },
  (t) => [index('roast_events_user_roast_idx').on(t.userId, t.roastId, t.shownAt)],
);

export const blocks = pgTable(
  'blocks',
  {
    blockerId: uuid('blocker_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    blockedId: uuid('blocked_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    ...timestamps,
  },
  (t) => [primaryKey({ columns: [t.blockerId, t.blockedId] })],
);

export const reportStatusEnum = pgEnum('report_status', ['open', 'dismissed', 'actioned']);

export const reports = pgTable(
  'reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reporterId: uuid('reporter_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    reportedId: uuid('reported_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    reason: text('reason').notNull(),
    comment: text('comment'),
    status: reportStatusEnum('status').notNull().default('open'),
    resolvedBy: uuid('resolved_by').references(() => users.id, { onDelete: 'set null' }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index('reports_status_created_idx').on(t.status, t.createdAt)],
);

export const verificationResultEnum = pgEnum('verification_result', ['match', 'no_match', 'no_face']);

/** One row per selfie verification attempt. Never stores the image. */
export const verificationAttempts = pgTable(
  'verification_attempts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    result: verificationResultEnum('result').notNull(),
    ...timestamps,
  },
  (t) => [index('verification_attempts_user_created_idx').on(t.userId, t.createdAt)],
);

/** Immutable snapshot of something a user shared on X. Its public page never shows who shared it. */
export const shares = pgTable('shares', {
  id: text('id').primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull(),
  roastId: text('roast_id'),
  text: text('text').notNull(),
  elo: integer('elo'),
  ...timestamps,
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Photo = typeof photos.$inferSelect;
export type Swipe = typeof swipes.$inferSelect;
export type Match = typeof matches.$inferSelect;
export type EloEvent = typeof eloEvents.$inferSelect;
export type Block = typeof blocks.$inferSelect;
export type Report = typeof reports.$inferSelect;
export type Share = typeof shares.$inferSelect;
