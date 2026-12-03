import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { Complaint, ComplaintStatus, ComplaintType } from '../../entities';
import type { MailService } from '../../mail/mail.service';
import { MemberContentService } from '../../member/member-content.service';
import { MemberComplaintsQueryDto } from '../../member/member.dto';
import { StorageService } from '../../storage/storage.service';
import { hasTestDb, openTestDb, resetDb, seed } from '../testing/test-db';
import { AdminComplaintQueryDto, UpdateComplaintStatusDto } from './admin-complaints.dto';
import { AdminComplaintsService } from './admin-complaints.service';

const query = (params: Partial<AdminComplaintQueryDto> = {}) => Object.assign(new AdminComplaintQueryDto(), params);
const change = (status: `${UpdateComplaintStatusDto['status']}`, resolutionNote?: string) =>
  Object.assign(new UpdateComplaintStatusDto(), { status, resolutionNote });
const invalidFields = async (body: object) =>
  (await validate(plainToInstance(UpdateComplaintStatusDto, body))).map((error) => error.property);

describe('UpdateComplaintStatusDto', () => {
  it('requires a text reply to close, and checks the optional one when starting work', async () => {
    expect(await invalidFields({ status: 'in_progress' })).toEqual([]);
    expect(await invalidFields({ status: 'resolved' })).toEqual(['resolutionNote']);
    expect(await invalidFields({ status: 'in_progress', resolutionNote: { a: 1 } })).toEqual(['resolutionNote']);
    expect(await invalidFields({ status: 'in_progress', resolutionNote: 'x'.repeat(2001) })).toEqual([
      'resolutionNote',
    ]);
  });
});

/** Chạy trên Postgres cục bộ (xem testing/test-db.ts); bỏ qua nếu không đặt ADMIN_TEST_DATABASE_URL. */
describe.skipIf(!hasTestDb)('Complaints on local Postgres', () => {
  let ds: DataSource;
  let service: AdminComplaintsService;
  let member: MemberContentService;
  let memberId: string;
  const send = vi.fn(async () => {});
  // Ảnh có tên chứa "lost" giả lập tệp đã mất trên Storage; phần ghép kết quả là code thật.
  const storage = Object.assign(Object.create(StorageService.prototype) as StorageService, {
    assertOwnedImages: async () => {},
    signedUrl: async (_: string, path: string) => {
      if (path.includes('lost')) throw new Error('not found');
      return `https://signed.test/${path}`;
    },
  });

  beforeAll(async () => {
    ds = await openTestDb();
    service = new AdminComplaintsService(ds.getRepository(Complaint), { send } as unknown as MailService, storage);
    member = new MemberContentService(ds, storage);
  }, 30000);

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await resetDb(ds);
    send.mockClear();
    memberId = await seed.user(ds, 'Khách Khiếu Nại', 'khach@test.local');
  });

  async function complaint(extra: { orderId?: string; imageUrls?: string[] } = {}) {
    return member.createComplaint(memberId, {
      type: ComplaintType.Service,
      subject: 'Giao hàng trễ',
      content: 'Đơn đến muộn 3 ngày',
      ...extra,
    });
  }

  async function order() {
    const bookId = await seed.book(ds, { title: 'Sách' });
    return seed.order(ds, { bookId, userId: memberId, method: 'cod' });
  }

  it('shows the member the order code in the list and the detail', async () => {
    const o = await order();
    const created = await complaint({ orderId: o.id });
    await complaint();

    expect(created).toMatchObject({ orderId: o.id, orderCode: o.code });
    const { items } = await member.complaints(memberId, new MemberComplaintsQueryDto());
    expect(items.map((c) => c.orderCode).sort()).toEqual([null, o.code].sort());
  });

  it('still shows a complaint, to both sides, when a photo is gone from storage', async () => {
    const { id } = await complaint({ imageUrls: ['m/a.webp', 'm/lost.webp'] });

    expect((await member.complaint(memberId, id)).imageUrls).toEqual(['https://signed.test/m/a.webp']);
    expect(await service.detail(id)).toMatchObject({
      imageUrls: ['https://signed.test/m/a.webp'],
      missingImages: 1,
    });
    await expect(service.setStatus(id, change('resolved', 'Đã hoàn phí'))).resolves.toBeTruthy();
  });

  it('counts by status, then takes a complaint to resolved with one reply and one mail', async () => {
    const o = await order();
    const { id } = await complaint({ orderId: o.id });
    await complaint();

    await service.setStatus(id, change('in_progress'));
    expect(send).not.toHaveBeenCalled();
    expect(await service.stats()).toEqual({ total: 2, new: 1, inProgress: 1, resolved: 0, rejected: 0 });
    expect((await service.list(query({ status: ComplaintStatus.InProgress }))).items.map((c) => c.id)).toEqual([id]);

    const { complaint: done } = await service.setStatus(id, change('resolved', '  Đã hoàn phí ship  '));

    expect(done).toMatchObject({ status: 'resolved', resolutionNote: 'Đã hoàn phí ship', orderCode: o.code });
    expect(done.resolvedAt).toBeInstanceOf(Date);
    expect(send).toHaveBeenCalledTimes(1);
    expect(await member.complaint(memberId, id)).toMatchObject({
      status: 'resolved',
      resolutionNote: 'Đã hoàn phí ship',
    });
    await expect(service.setStatus(id, change('rejected', 'muộn'))).rejects.toMatchObject({ status: 422 });
  });

  it('lets only one of two competing replies through', async () => {
    const { id } = await complaint();

    const results = await Promise.allSettled([
      service.setStatus(id, change('resolved', 'A')),
      service.setStatus(id, change('rejected', 'B')),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('refuses an order that belongs to someone else', async () => {
    const o = await order();
    const other = await seed.user(ds, 'Khác', 'khac@test.local');

    await expect(
      member.createComplaint(other, { orderId: o.id, type: ComplaintType.Order, subject: 's', content: 'c' }),
    ).rejects.toMatchObject({ status: 404 });
  });
});
