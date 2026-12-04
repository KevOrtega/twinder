import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './configure-app';

async function bootstrap() {
  // Local development: load apps/api/.env when present (production uses real env vars).
  try {
    process.loadEnvFile();
  } catch {
    // no .env file
  }

  const app = configureApp(await NestFactory.create(AppModule));
  await app.listen(Number(process.env.PORT ?? 3000));
}

void bootstrap();
