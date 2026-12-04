import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { resolveReportSchema } from '@twinder/shared';
import { CurrentUser, SessionGuard } from '../auth/session.guard';
import { parseBody } from '../common/parse-body';
import type { User } from '../db/schema';
import { AdminGuard } from './admin.guard';
import { AdminService } from './admin.service';

@Controller('admin')
@UseGuards(SessionGuard, AdminGuard)
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('reports')
  reports() {
    return this.admin.openReports();
  }

  @Post('reports/:id/resolve')
  @HttpCode(204)
  async resolve(@CurrentUser() user: User, @Param('id', new ParseUUIDPipe()) id: string, @Body() body: unknown) {
    await this.admin.resolve(user, id, parseBody(resolveReportSchema, body));
  }

  @Post('users/:id/suspend')
  @HttpCode(204)
  async suspend(@Param('id', new ParseUUIDPipe()) id: string) {
    await this.admin.suspend(id);
  }
}
