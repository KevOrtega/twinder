import { Module } from '@nestjs/common';
import { SessionModule } from '../auth/session.module';
import { PublicShareController } from './public-share.controller';
import { ShareController } from './share.controller';
import { ShareService } from './share.service';

@Module({
  imports: [SessionModule],
  controllers: [ShareController, PublicShareController],
  providers: [ShareService],
})
export class ShareModule {}
