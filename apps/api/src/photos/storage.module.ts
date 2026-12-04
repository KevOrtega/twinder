import { Global, Module } from '@nestjs/common';
import { createRekognition, REKOGNITION, RekognitionLike } from '../aws/rekognition';
import { ENV, Env } from '../config/env';
import { MODERATION, PassThroughModerationService, RekognitionModerationService } from './moderation.service';
import { S3StorageService, STORAGE } from './storage.service';

@Global()
@Module({
  providers: [
    { provide: STORAGE, inject: [ENV], useFactory: (env: Env) => new S3StorageService(env) },
    { provide: REKOGNITION, inject: [ENV], useFactory: createRekognition },
    {
      provide: MODERATION,
      inject: [REKOGNITION],
      useFactory: (client: RekognitionLike | null) =>
        client ? new RekognitionModerationService(client) : new PassThroughModerationService(),
    },
  ],
  exports: [STORAGE, MODERATION, REKOGNITION],
})
export class StorageModule {}
