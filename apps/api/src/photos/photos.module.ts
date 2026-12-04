import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { FETCH } from '../auth/x-oauth.client';
import { SessionModule } from '../auth/session.module';
import { UsersModule } from '../users/users.module';
import { PhotosController } from './photos.controller';
import { PhotosService } from './photos.service';
import { UserThrottlerGuard } from './user-throttler.guard';

@Module({
  imports: [
    SessionModule,
    UsersModule,
    ThrottlerModule.forRoot([{ name: 'uploads', ttl: 60 * 60 * 1000, limit: 20 }]),
  ],
  controllers: [PhotosController],
  providers: [PhotosService, UserThrottlerGuard, { provide: FETCH, useValue: fetch }],
})
export class PhotosModule {}
