import { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { ENV, Env } from './config/env';

/** Shared setup for main.ts and tests. */
export function configureApp<T extends INestApplication>(app: T): T {
  const env = app.get<Env>(ENV);
  app.setGlobalPrefix('api');
  app.use(cookieParser(env.SESSION_SECRET));
  return app;
}
