import { sql } from 'drizzle-orm';
import {
  boolean,
  date,
  integer,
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
    ...timestamps,
  },
  (t) => [unique('photos_user_position_unique').on(t.userId, t.position)],
);

export type User = typeof users.$inferSelect;
export type Photo = typeof photos.$inferSelect;
