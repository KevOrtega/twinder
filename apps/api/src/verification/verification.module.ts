import { Module } from '@nestjs/common';
import { REKOGNITION, RekognitionLike } from '../aws/rekognition';
import { SessionModule } from '../auth/session.module';
import { FACE_COMPARER, RekognitionFaceComparer } from './face-comparer';
import { VerificationController } from './verification.controller';
import { VerificationService } from './verification.service';

@Module({
  imports: [SessionModule],
  controllers: [VerificationController],
  providers: [
    VerificationService,
    {
      provide: FACE_COMPARER,
      inject: [REKOGNITION],
      useFactory: (client: RekognitionLike | null) => (client ? new RekognitionFaceComparer(client) : null),
    },
  ],
})
export class VerificationModule {}
