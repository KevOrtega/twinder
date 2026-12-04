import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser, SessionGuard } from '../auth/session.guard';
import { parseBody } from '../common/parse-body';
import type { User } from '../db/schema';
import { DeckService } from './deck.service';

const deckQuerySchema = z.object({ limit: z.coerce.number().int().min(1).max(20).default(10) });

@Controller('deck')
@UseGuards(SessionGuard)
export class DeckController {
  constructor(private readonly decks: DeckService) {}

  @Get()
  deck(@CurrentUser() user: User, @Query() query: unknown) {
    return this.decks.deck(user, parseBody(deckQuerySchema, query).limit);
  }
}
