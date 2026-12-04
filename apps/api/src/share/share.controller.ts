import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { createShareSchema } from '@twinder/shared';
import { CurrentUser, SessionGuard } from '../auth/session.guard';
import { parseBody } from '../common/parse-body';
import type { User } from '../db/schema';
import { ShareService } from './share.service';

@Controller('shares')
@UseGuards(SessionGuard)
export class ShareController {
  constructor(private readonly shares: ShareService) {}

  @Post()
  @HttpCode(201)
  create(@CurrentUser() user: User, @Body() body: unknown) {
    return this.shares.create(user, parseBody(createShareSchema, body));
  }
}
