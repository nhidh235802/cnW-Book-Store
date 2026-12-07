import 'reflect-metadata';
import { ConflictException, UnprocessableEntityException } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import { hasTestDb, openTestDb, resetDb, seed } from '../admin/testing/test-db';
import { ContactMessage, ContactMessageStatus, NewsletterSubscriber, StaticPage } from '../entities';
import { ContentService } from './content.service';
import { AdminContactQueryDto } from './content.dto';

describe.skipIf(!hasTestDb)('Content on local Postgres', () => {
  let ds: DataSource;
  let service: ContentService;
  let adminId: string;
  let memberId: string;

  beforeAll(async () => {
    ds = await openTestDb();
    service = new ContentService(ds.getRepository(StaticPage), ds.getRepository(ContactMessage), ds.getRepository(NewsletterSubscriber));
  }, 30000);

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await resetDb(ds);
    adminId = await seed.user(ds, 'Quản Trị', 'admin@test.local');
    memberId = await seed.user(ds, 'Khách', 'member@test.local');
  });
  describe('contact messages', () => {
    const send = (userId?: string) =>
      service.createContact(
        {
          name: 'An',
          email: 'an@test.local',
          subject: 'Hi',
          message: 'Question',
        },
        userId,
      );
    const move = (id: string, status: ContactMessageStatus) =>
      service.updateContactStatus(id, { status });

    it('answers 409 when replying to a closed message', async () => {
      const { id } = await send(memberId);
      await move(id, ContactMessageStatus.Closed);
      await expect(
        service.replyContact(id, { reply: 'Late' }, adminId),
      ).rejects.toThrow(ConflictException);
    });

    it('cannot be marked replied without a reply', async () => {
      const { id } = await send(memberId);
      await expect(move(id, ContactMessageStatus.Replied)).rejects.toThrow(
        UnprocessableEntityException,
      );
    });

    it('cannot go back to new or in progress once answered', async () => {
      const { id } = await send(memberId);
      await service.replyContact(id, { reply: 'Answer' }, adminId);
      await expect(move(id, ContactMessageStatus.New)).rejects.toThrow(
        UnprocessableEntityException,
      );
      await expect(move(id, ContactMessageStatus.InProgress)).rejects.toThrow(
        UnprocessableEntityException,
      );
    });

    it('reopens a closed message to match whether it was answered', async () => {
      const silent = await send(memberId);
      await move(silent.id, ContactMessageStatus.Closed);
      await expect(
        move(silent.id, ContactMessageStatus.Replied),
      ).rejects.toThrow(UnprocessableEntityException);
      expect(
        (await move(silent.id, ContactMessageStatus.InProgress)).contact.status,
      ).toBe('in_progress');

      const answered = await send(memberId);
      await service.replyContact(answered.id, { reply: 'Answer' }, adminId);
      await move(answered.id, ContactMessageStatus.Closed);
      await expect(move(answered.id, ContactMessageStatus.New)).rejects.toThrow(
        UnprocessableEntityException,
      );
      const reopened = await move(answered.id, ContactMessageStatus.Replied);
      expect(reopened).toMatchObject({
        previousStatus: 'closed',
        contact: { status: 'replied' },
      });
    });

    it('shows the member the reply, and counts by status for the admin', async () => {
      const { id } = await send(memberId);
      await send();
      await service.replyContact(id, { reply: '  Answer  ' }, adminId);
      expect((await service.myContacts(memberId, 1, 10)).items).toMatchObject([
        { id, adminReply: 'Answer', status: 'replied' },
      ]);
      expect(await service.contactStats()).toEqual({
        total: 2,
        new: 1,
        inProgress: 0,
        replied: 1,
        closed: 0,
      });
      const page = await service.adminContacts(
        Object.assign(new AdminContactQueryDto(), { sort: 'created_asc' }),
      );
      expect(page.items[0].id).toBe(id);
    });
  });
});
