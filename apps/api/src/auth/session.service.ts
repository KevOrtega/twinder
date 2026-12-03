import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { DB, Database } from '../db/db';
import { sessions, User, users } from '../db/schema';
import { SESSION_TTL_MS } from './cookies';

@Injectable()
export class SessionService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async create(userId: string): Promise<string> {
    const id = randomBytes(32).toString('base64url');
    await this.db.insert(sessions).values({ id, userId, expiresAt: new Date(Date.now() + SESSION_TTL_MS) });
    return id;
  }

  /** The active user behind a live session, or null. Touches lastActiveAt. */
  async resolve(id: string): Promise<User | null> {
    const [row] = await this.db
      .select({ user: users })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.id, id), gt(sessions.expiresAt, new Date()), eq(users.status, 'active')));
    if (!row) return null;
    const [user] = await this.db
      .update(users)
      .set({ lastActiveAt: new Date() })
      .where(eq(users.id, row.user.id))
      .returning();
    return user;
  }

  async destroy(id: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.id, id));
  }
}
