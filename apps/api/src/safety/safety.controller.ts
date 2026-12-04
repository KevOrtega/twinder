import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { blockSchema, reportSchema } from '@twinder/shared';
import { CurrentUser, SessionGuard } from '../auth/session.guard';
import { parseBody } from '../common/parse-body';
import type { User } from '../db/schema';
import { SafetyService } from './safety.service';

@Controller()
@UseGuards(SessionGuard)
export class SafetyController {
  constructor(private readonly safety: SafetyService) {}

  @Post('blocks')
  @HttpCode(204)
  async block(@CurrentUser() user: User, @Body() body: unknown) {
    await this.safety.block(user.id, parseBody(blockSchema, body).targetId);
  }

  @Post('reports')
  @HttpCode(201)
  report(@CurrentUser() user: User, @Body() body: unknown) {
    return this.safety.report(user.id, parseBody(reportSchema, body));
  }
}
