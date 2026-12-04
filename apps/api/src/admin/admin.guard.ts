import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { User } from '../db/schema';

/** Must run after SessionGuard. */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const user = ctx.switchToHttp().getRequest<{ user?: User }>().user;
    if (user?.role !== 'admin') throw new ForbiddenException({ error: 'forbidden' });
    return true;
  }
}
