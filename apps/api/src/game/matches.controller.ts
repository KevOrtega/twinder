import { Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { CurrentUser, SessionGuard } from '../auth/session.guard';
import type { User } from '../db/schema';
import { MatchesService } from './matches.service';

@Controller('matches')
@UseGuards(SessionGuard)
export class MatchesController {
  constructor(private readonly matches: MatchesService) {}

  @Get()
  list(@CurrentUser() user: User) {
    return this.matches.list(user);
  }

  @Delete(':id')
  @HttpCode(204)
  unmatch(@CurrentUser() user: User, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.matches.unmatch(user, id);
  }
}
