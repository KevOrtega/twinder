import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { pickRoast, ROASTS, shareText, xIntentUrl, type CreateShare, type ShareResponse } from '@twinder/shared';
import { randomInt } from 'node:crypto';
import { ENV, Env } from '../config/env';
import { DB, Database } from '../db/db';
import { Share, shares, User } from '../db/schema';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
export const SHARE_ID_LENGTH = 10;

export function newShareId(): string {
  return Array.from({ length: SHARE_ID_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
}

@Injectable()
export class ShareService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async create(me: User, input: CreateShare): Promise<ShareResponse> {
    let row: typeof shares.$inferInsert;
    if (input.kind === 'roast') {
      if (!ROASTS[input.roastId].shareable) throw new BadRequestException({ error: 'not_shareable' });
      const text = shareText({ kind: 'roast', text: pickRoast(input.roastId).text });
      row = { id: newShareId(), userId: me.id, kind: 'roast', roastId: input.roastId, text };
    } else {
      row = { id: newShareId(), userId: me.id, kind: 'elo', elo: me.elo, text: shareText({ kind: 'elo', elo: me.elo }) };
    }
    await this.db.insert(shares).values(row);
    const url = `${this.env.WEB_ORIGIN}/s/${row.id}`;
    return { id: row.id, url, intentUrl: xIntentUrl(row.text, url) };
  }

  async find(id: string): Promise<Share | null> {
    const [row] = await this.db.select().from(shares).where(eq(shares.id, id));
    return row ?? null;
  }
}
