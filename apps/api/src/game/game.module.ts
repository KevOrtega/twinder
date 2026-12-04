import { Module } from '@nestjs/common';
import { SessionModule } from '../auth/session.module';
import { CandidatesRepo } from './candidates.repo';
import { DeckController } from './deck.controller';
import { DeckService } from './deck.service';
import { ProfileGate } from './profile';
import { EloController } from './elo.controller';
import { EloService } from './elo.service';
import { MatchesController } from './matches.controller';
import { MatchesService } from './matches.service';
import { RoastService } from './roast.service';
import { SwipeController } from './swipe.controller';
import { SwipeService } from './swipe.service';
import { UserThrottlerGuard } from '../common/user-throttler.guard';

@Module({
  imports: [SessionModule],
  controllers: [DeckController, SwipeController, MatchesController, EloController],
  providers: [
    CandidatesRepo,
    DeckService,
    EloService,
    MatchesService,
    ProfileGate,
    RoastService,
    SwipeService,
    UserThrottlerGuard,
  ],
})
export class GameModule {}
