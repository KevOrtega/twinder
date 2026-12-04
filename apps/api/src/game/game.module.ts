import { Module } from '@nestjs/common';
import { SessionModule } from '../auth/session.module';
import { CandidatesRepo } from './candidates.repo';
import { DeckController } from './deck.controller';
import { DeckService } from './deck.service';
import { ProfileGate } from './profile';
import { RoastService } from './roast.service';

@Module({
  imports: [SessionModule],
  controllers: [DeckController],
  providers: [CandidatesRepo, DeckService, ProfileGate, RoastService],
})
export class GameModule {}
