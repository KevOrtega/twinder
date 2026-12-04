import { SkipThrottle } from '@nestjs/throttler';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { z } from 'zod';
import { CurrentUser, SessionGuard } from '../auth/session.guard';
import { parseBody } from '../common/parse-body';
import type { User } from '../db/schema';
import { PhotosService } from './photos.service';
import { UserThrottlerGuard } from '../common/user-throttler.guard';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const orderSchema = z.strictObject({ ids: z.array(z.uuid()).min(1).max(6) });

@Controller('me/photos')
@UseGuards(SessionGuard)
export class PhotosController {
  constructor(private readonly photos: PhotosService) {}

  @Post()
  @HttpCode(201)
  @UseGuards(UserThrottlerGuard)
  @SkipThrottle({ swipes: true })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES } }))
  upload(@CurrentUser() user: User, @UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException({ error: 'missing_file' });
    return this.photos.upload(user, file.buffer);
  }

  @Post('import-x')
  @HttpCode(201)
  @UseGuards(UserThrottlerGuard)
  @SkipThrottle({ swipes: true })
  importFromX(@CurrentUser() user: User) {
    return this.photos.importFromX(user);
  }

  @Delete(':id')
  remove(@CurrentUser() user: User, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.photos.remove(user, id);
  }

  @Patch('order')
  reorder(@CurrentUser() user: User, @Body() body: unknown) {
    return this.photos.reorder(user, parseBody(orderSchema, body).ids);
  }
}
