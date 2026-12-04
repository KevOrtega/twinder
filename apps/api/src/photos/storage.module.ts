import { Global, Module } from '@nestjs/common';
import { ENV, Env } from '../config/env';
import { MODERATION, PassThroughModerationService } from './moderation.service';
import { S3StorageService, STORAGE } from './storage.service';

@Global()
@Module({
  providers: [
    { provide: STORAGE, inject: [ENV], useFactory: (env: Env) => new S3StorageService(env) },
    { provide: MODERATION, useClass: PassThroughModerationService },
  ],
  exports: [STORAGE, MODERATION],
})
export class StorageModule {}
