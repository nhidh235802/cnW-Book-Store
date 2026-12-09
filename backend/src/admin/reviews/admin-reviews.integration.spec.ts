import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { Complaint, ComplaintStatus } from '../../entities';
import type { MailService } from '../../mail/mail.service';
import type { StorageService } from '../../storage/storage.service';
import { AdminComplaintsService } from '../complaints/admin-complaints.service';
import { hasTestDb, openTestDb, resetDb, seed } from '../testing/test-db';

/** Chạy trên Postgres cục bộ (xem testing/test-db.ts); bỏ qua nếu không đặt ADMIN_TEST_DATABASE_URL. */
describe.skipIf(!hasTestDb)('Complaint moderation on local Postgres', () => {
  let ds: DataSource;
  let complaints: AdminComplaintsService;
  const send = vi.fn(async () => {});
  const mail = { send } as unknown as MailService;

  beforeAll(async () => {
    ds = await openTestDb();
    complaints = new AdminComplaintsService(ds.getRepository(Complaint), mail, {
      availableEvidenceUrls: async () => ({ urls: [], missing: 0 }),
    } as unknown as StorageService);
  }, 30000);

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await resetDb(ds);
    send.mockClear();
  });

  it('rejects the second admin on a complaint that changed after it was read', async () => {
    const userId = await seed.user(ds, 'Khách', 'khach@test.local');
    const [{ id }] = (await ds.query(
      `insert into complaints(user_id, type, subject, content)
       values ($1, (enum_range(null::complaint_type))[1], 'Chủ đề', 'Nội dung') returning id`,
      [userId],
    )) as { id: string }[];
    const repo = ds.getRepository(Complaint);
    const stale = await repo.findOneOrFail({ where: { id }, relations: { user: true } });

    const first = await complaints.setStatus(id, { status: ComplaintStatus.InProgress });
    expect(first).toMatchObject({ previousStatus: 'new', complaint: { status: 'in_progress' } });

    const spy = vi.spyOn(repo, 'findOne').mockResolvedValueOnce(stale);
    try {
      await expect(
        complaints.setStatus(id, { status: ComplaintStatus.Rejected, resolutionNote: 'Muộn' }),
      ).rejects.toMatchObject({ status: 409 });
    } finally {
      spy.mockRestore();
    }
    expect((await complaints.detail(id)).status).toBe('in_progress');
    expect(send).not.toHaveBeenCalled();
  });
});