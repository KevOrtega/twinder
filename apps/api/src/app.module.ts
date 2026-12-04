import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { ConfigModule } from './config/config.module';
import { DbModule } from './db/db.module';
import { GameModule } from './game/game.module';
import { HealthController } from './health/health.controller';
import { PhotosModule } from './photos/photos.module';
import { StorageModule } from './photos/storage.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [ConfigModule, DbModule.forRoot(), StorageModule, AuthModule, UsersModule, PhotosModule, GameModule],
  controllers: [HealthController],
})
export class AppModule {}
