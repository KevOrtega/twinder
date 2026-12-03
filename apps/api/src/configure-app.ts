import { INestApplication } from '@nestjs/common';

/** Shared setup for main.ts and tests. */
export function configureApp<T extends INestApplication>(app: T): T {
  app.setGlobalPrefix('api');
  return app;
}
