import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { SessionModule } from './session.module';
import { XOAuthClient } from './x-oauth.client';

@Module({
  imports: [SessionModule, UsersModule],
  controllers: [AuthController],
  providers: [XOAuthClient],
})
export class AuthModule {}
