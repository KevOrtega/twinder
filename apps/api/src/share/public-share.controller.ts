import { Controller, Get, Inject, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ENV, Env } from '../config/env';
import { renderOgPng } from './og-image';
import { NOT_FOUND_HTML, sharePageHtml } from './share-page';
import { ShareService } from './share.service';

/** Public, outside the /api prefix: /s/:id and /s/:id/og.png. */
@Controller('s')
export class PublicShareController {
  constructor(
    private readonly shares: ShareService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Get(':id')
  async page(@Param('id') id: string, @Res() res: Response) {
    const share = await this.shares.find(id);
    res.type('html');
    if (!share) return res.status(404).send(NOT_FOUND_HTML);
    res.set('Cache-Control', 'public, max-age=300').send(sharePageHtml(share, this.env.WEB_ORIGIN));
  }

  @Get(':id/og.png')
  async image(@Param('id') id: string, @Res() res: Response) {
    const share = await this.shares.find(id);
    if (!share) return res.status(404).type('text').send('not found');
    res
      .type('png')
      .set('Cache-Control', 'public, max-age=31536000, immutable')
      .send(await renderOgPng(share));
  }
}
