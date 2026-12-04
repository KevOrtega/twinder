import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { profileUpdateSchema } from '@twinder/shared';
import { z } from 'zod';
import { CurrentUser, SessionGuard } from '../auth/session.guard';
import { parseBody } from '../common/parse-body';
import type { User } from '../db/schema';
import { UsersService } from './users.service';

const eloVisibilitySchema = z.strictObject({ public: z.boolean() });

@Controller('me')
@UseGuards(SessionGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  me(@CurrentUser() user: User) {
    return this.users.getMe(user);
  }

  @Patch()
  update(@CurrentUser() user: User, @Body() body: unknown) {
    return this.users.updateProfile(user, parseBody(profileUpdateSchema, body));
  }

  @Patch('elo-visibility')
  eloVisibility(@CurrentUser() user: User, @Body() body: unknown) {
    return this.users.setEloVisibility(user, parseBody(eloVisibilitySchema, body).public);
  }
}
