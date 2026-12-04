import { Module } from '@nestjs/common';
import { SessionModule } from '../auth/session.module';
import { CandidatesRepo } from './candidates.repo';
import { DeckController } from './deck.controller';
import { DeckService } from './deck.service';
import { ProfileGate } from './profile';
import { EloService } from './elo.service';
import { RoastService } from './roast.service';
import { SwipeController } from './swipe.controller';
import { SwipeService } from './swipe.service';
import { UserThrottlerGuard } from '../common/user-throttler.guard';

@Module({
  imports: [SessionModule],
  controllers: [DeckController, SwipeController],
  providers: [CandidatesRepo, DeckService, EloService, ProfileGate, RoastService, SwipeService, UserThrottlerGuard],
  exports: [ProfileGate, RoastService, SwipeService, CandidatesRepo],
})
export class GameModule {}
