import { Module } from '@nestjs/common';
import { FETCH } from '../auth/x-oauth.client';
import { SessionModule } from '../auth/session.module';
import { UsersModule } from '../users/users.module';
import { PhotosController } from './photos.controller';
import { PhotosService } from './photos.service';
import { UserThrottlerGuard } from '../common/user-throttler.guard';

@Module({
  imports: [
    SessionModule,
    UsersModule,
  ],
  controllers: [PhotosController],
  providers: [PhotosService, UserThrottlerGuard, { provide: FETCH, useValue: fetch }],
})
export class PhotosModule {}
