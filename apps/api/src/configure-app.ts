import { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { ENV, Env } from './config/env';

/** Shared setup for main.ts and tests. */
export function configureApp<T extends INestApplication>(app: T): T {
  const env = app.get<Env>(ENV);
  // Shared links live at the root (/s/:id) so they read well on X.
  app.setGlobalPrefix('api', { exclude: ['s/{*path}'] });
  app.use(cookieParser(env.SESSION_SECRET));
  // Behind Caddy + Railway's edge: needed for `secure` cookies and per-IP rate limits.
  (app.getHttpAdapter().getInstance() as { set(k: string, v: unknown): void }).set('trust proxy', 1);
  return app;
}
