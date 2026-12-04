import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { z } from 'zod';
import { CurrentUser, SessionGuard } from '../auth/session.guard';
import { parseBody } from '../common/parse-body';
import { UserThrottlerGuard } from '../common/user-throttler.guard';
import type { User } from '../db/schema';
import { SwipeService } from './swipe.service';

const swipeSchema = z.strictObject({ targetId: z.uuid(), direction: z.enum(['like', 'pass']) });

@Controller('swipes')
@UseGuards(SessionGuard, UserThrottlerGuard)
@SkipThrottle({ uploads: true })
export class SwipeController {
  constructor(private readonly swipes: SwipeService) {}

  @Post()
  @HttpCode(200)
  swipe(@CurrentUser() user: User, @Body() body: unknown) {
    const { targetId, direction } = parseBody(swipeSchema, body);
    return this.swipes.swipe(user, targetId, direction);
  }
}
