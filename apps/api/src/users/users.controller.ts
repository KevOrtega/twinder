import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentUser, SessionGuard } from '../auth/session.guard';
import type { User } from '../db/schema';
import { UsersService } from './users.service';

@Controller('me')
@UseGuards(SessionGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  me(@CurrentUser() user: User) {
    return this.users.getMe(user);
  }
}
