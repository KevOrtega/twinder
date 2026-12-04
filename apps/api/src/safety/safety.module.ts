import { Module } from '@nestjs/common';
import { SessionModule } from '../auth/session.module';
import { SafetyController } from './safety.controller';
import { SafetyService } from './safety.service';

@Module({
  imports: [SessionModule],
  controllers: [SafetyController],
  providers: [SafetyService],
})
export class SafetyModule {}
