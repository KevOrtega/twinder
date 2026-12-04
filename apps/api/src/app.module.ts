import { Module } from '@nestjs/common';
import { AdminModule } from './admin/admin.module';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module';
import { ConfigModule } from './config/config.module';
import { DbModule } from './db/db.module';
import { GameModule } from './game/game.module';
import { HealthController } from './health/health.controller';
import { PhotosModule } from './photos/photos.module';
import { StorageModule } from './photos/storage.module';
import { SafetyModule } from './safety/safety.module';
import { ShareModule } from './share/share.module';
import { UsersModule } from './users/users.module';
import { VerificationModule } from './verification/verification.module';

const HOUR_MS = 60 * 60 * 1000;

@Module({
  imports: [
    ConfigModule,
    ThrottlerModule.forRoot([
      { name: 'uploads', ttl: HOUR_MS, limit: 20 },
      { name: 'swipes', ttl: HOUR_MS, limit: 600 },
    ]),
    DbModule.forRoot(),
    StorageModule,
    AuthModule,
    UsersModule,
    PhotosModule,
    GameModule,
    SafetyModule,
    AdminModule,
    VerificationModule,
    ShareModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
