import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, count, eq, inArray } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { AdminReportDto, ReportReason, ResolveReport } from '@twinder/shared';
import { DB, Database } from '../db/db';
import { photos, reports, sessions, User, users } from '../db/schema';
import { STORAGE, StorageService } from '../photos/storage.service';
import { syncProfileVerification } from '../verification/profile-verification';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

@Injectable()
export class AdminService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(STORAGE) private readonly storage: StorageService,
  ) {}

  /** Open reports, oldest first. */
  async openReports(): Promise<AdminReportDto[]> {
    const reporter = alias(users, 'reporter');
    const rows = await this.db
      .select({ report: reports, reporter: { id: reporter.id, xUsername: reporter.xUsername }, reported: users })
      .from(reports)
      .innerJoin(reporter, eq(reporter.id, reports.reporterId))
      .innerJoin(users, eq(users.id, reports.reportedId))
      .where(eq(reports.status, 'open'))
      .orderBy(asc(reports.createdAt));
    if (rows.length === 0) return [];
    const reportedIds = [...new Set(rows.map((r) => r.reported.id))];
    const counts = new Map(
      (
        await this.db
          .select({ id: reports.reportedId, n: count() })
          .from(reports)
          .where(and(eq(reports.status, 'open'), inArray(reports.reportedId, reportedIds)))
          .groupBy(reports.reportedId)
      ).map((c) => [c.id, c.n]),
    );
    const photoRows = await this.db
      .select()
      .from(photos)
      .where(inArray(photos.userId, reportedIds))
      .orderBy(asc(photos.position));
    const photosByUser = new Map<string, AdminReportDto['reported']['photos']>();
    for (const p of photoRows) {
      const list = photosByUser.get(p.userId) ?? [];
      list.push({ id: p.id, url: await this.storage.signedUrl(p.storageKey), moderationStatus: p.moderationStatus });
      photosByUser.set(p.userId, list);
    }
    return rows.map(({ report, reporter: by, reported }) => ({
      id: report.id,
      reason: report.reason as ReportReason,
      comment: report.comment,
      createdAt: report.createdAt.toISOString(),
      reporter: by,
      reported: {
        id: reported.id,
        xUsername: reported.xUsername,
        xName: reported.xName,
        bio: reported.bio,
        status: reported.status,
        openReports: counts.get(reported.id) ?? 0,
        photos: photosByUser.get(reported.id) ?? [],
      },
    }));
  }

  async resolve(admin: User, reportId: string, action: ResolveReport): Promise<void> {
    await this.db.transaction(async (tx) => {
      const [report] = await tx
        .select()
        .from(reports)
        .where(and(eq(reports.id, reportId), eq(reports.status, 'open')))
        .for('update');
      if (!report) throw new NotFoundException({ error: 'not_found' });
      if (action.action === 'hide_photo') {
        const hidden = await tx
          .update(photos)
          .set({ moderationStatus: 'rejected' })
          .where(and(eq(photos.id, action.photoId), eq(photos.userId, report.reportedId)))
          .returning({ id: photos.id });
        if (hidden.length === 0) throw new NotFoundException({ error: 'not_found' });
        // The profile keeps its check only if another verified photo remains (spec §6.5).
        await syncProfileVerification(tx, report.reportedId);
      }
      if (action.action === 'suspend') await this.suspendIn(tx, report.reportedId);
      await tx
        .update(reports)
        .set({
          status: action.action === 'dismiss' ? 'dismissed' : 'actioned',
          resolvedBy: admin.id,
          resolvedAt: new Date(),
        })
        .where(eq(reports.id, reportId));
    });
  }

  async suspend(userId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const [u] = await tx.select({ id: users.id }).from(users).where(eq(users.id, userId));
      if (!u) throw new NotFoundException({ error: 'not_found' });
      await this.suspendIn(tx, userId);
    });
  }

  /** Suspends and logs out everywhere. */
  private async suspendIn(tx: Tx, userId: string): Promise<void> {
    await tx.update(users).set({ status: 'suspended' }).where(eq(users.id, userId));
    await tx.delete(sessions).where(eq(sessions.userId, userId));
  }
}
