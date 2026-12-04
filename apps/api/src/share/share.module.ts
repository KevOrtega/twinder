import { Module } from '@nestjs/common';
import { SessionModule } from '../auth/session.module';
import { ShareController } from './share.controller';
import { ShareService } from './share.service';

@Module({
  imports: [SessionModule],
  controllers: [ShareController],
  providers: [ShareService],
})
export class ShareModule {}
