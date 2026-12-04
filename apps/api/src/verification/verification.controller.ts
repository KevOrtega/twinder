import { Body, Controller, HttpCode, Post, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser, SessionGuard } from '../auth/session.guard';
import type { User } from '../db/schema';
import { VerificationService } from './verification.service';

const MAX_SELFIE_BYTES = 10 * 1024 * 1024;

@Controller('me/verification')
@UseGuards(SessionGuard)
export class VerificationController {
  constructor(private readonly verification: VerificationService) {}

  /** Multer keeps the upload in memory (no disk storage configured). */
  @Post()
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('selfie', { limits: { fileSize: MAX_SELFIE_BYTES } }))
  verify(
    @CurrentUser() user: User,
    @Body() body: { consent?: string },
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.verification.verify(user, file?.buffer, body?.consent === 'true');
  }
}
