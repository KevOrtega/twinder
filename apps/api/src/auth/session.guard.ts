import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { User } from '../db/schema';
import { SESSION_COOKIE } from './cookies';
import { SessionService } from './session.service';

type AuthedRequest = Request & { user?: User };

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly sessions: SessionService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const id: unknown = req.signedCookies?.[SESSION_COOKIE];
    const user = typeof id === 'string' ? await this.sessions.resolve(id) : null;
    if (!user) throw new UnauthorizedException({ error: 'unauthenticated' });
    req.user = user;
    return true;
  }
}

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): User => ctx.switchToHttp().getRequest<AuthedRequest>().user!,
);
