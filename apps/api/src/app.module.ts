import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { ConfigModule } from './config/config.module';
import { DbModule } from './db/db.module';
import { HealthController } from './health/health.controller';
import { UsersModule } from './users/users.module';

@Module({
  imports: [ConfigModule, DbModule.forRoot(), AuthModule, UsersModule],
  controllers: [HealthController],
})
export class AppModule {}
