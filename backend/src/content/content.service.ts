import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'node:crypto';
import { Brackets, Repository } from 'typeorm';
import { toPage } from '../common/dto/page.dto';
import { validationError } from '../common/errors';
import { ContactMessage, ContactMessageStatus, NewsletterStatus, NewsletterSubscriber, StaticPage } from '../entities';
import { AdminContactQueryDto, ContactMessageDto, ReplyContactDto, SaveStaticPageDto, UpdateContactStatusDto, UpdateStaticPageDto } from './content.dto';

/**
 * Trạng thái được chuyển tới bằng `PATCH …/status`, tùy tin đã được trả lời hay chưa:
 * đã trả lời thì chỉ còn `replied`/`closed`, chưa trả lời thì không thể là `replied`.
 */
const CONTACT_STATUSES = {
  answered: [ContactMessageStatus.Replied, ContactMessageStatus.Closed],
  unanswered: [
    ContactMessageStatus.New,
    ContactMessageStatus.InProgress,
    ContactMessageStatus.Closed,
  ],
};

const tokenHash = (token: string) =>
  createHash('sha256').update(token).digest('hex');

@Injectable()
export class ContentService {
  constructor(
    @InjectRepository(StaticPage)
    private readonly pages: Repository<StaticPage>,
    @InjectRepository(ContactMessage)
    private readonly contacts: Repository<ContactMessage>,
    @InjectRepository(NewsletterSubscriber)
    private readonly subscribers: Repository<NewsletterSubscriber>,
  ) {}

  private contactQuery() {
    return this.contacts
      .createQueryBuilder('c')
      .leftJoin('c.user', 'u')
      .addSelect(['u.id', 'u.fullName']);
  }

  async publicPage(slug: string) {
    const page = await this.pages.findOne({ where: { slug } });
    if (!page) throw new NotFoundException('Không tìm thấy trang');
    return page;
  }

  async adminPages(page: number, limit: number) {
    const [items, total] = await this.pages.findAndCount({
      order: { slug: 'ASC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return toPage(items, total, { page, limit });
  }

  async adminPage(id: string) {
    const page = await this.pages.findOne({ where: { id } });
    if (!page) throw new NotFoundException('Không tìm thấy trang');
    return page;
  }

  async createPage(dto: SaveStaticPageDto, adminId: string) {
    try {
      const page = await this.pages.save({ ...dto, updatedById: adminId });
      return page;
    } catch (error) {
      if (
        (error as { driverError?: { code?: string } }).driverError?.code ===
        '23505'
      ) {
        throw new ConflictException('Slug trang đã tồn tại');
      }
      throw error;
    }
  }

  async updatePage(id: string, dto: UpdateStaticPageDto, adminId: string) {
    const page = await this.pages.findOne({ where: { id } });
    if (!page) throw new NotFoundException('Không tìm thấy trang');
    try {
      return await this.pages.save({ ...page, ...dto, updatedById: adminId });
    } catch (error) {
      if (
        (error as { driverError?: { code?: string } }).driverError?.code ===
        '23505'
      ) {
        throw new ConflictException('Slug trang đã tồn tại');
      }
      throw error;
    }
  }

  async deletePage(id: string) {
    const result = await this.pages.delete(id);
    if (!result.affected) throw new NotFoundException('Không tìm thấy trang');
    return { id, deleted: true };
  }

  async createContact(dto: ContactMessageDto, userId?: string) {
    const accessToken = randomBytes(32).toString('base64url');
    const contact = await this.contacts.save({
      ...dto,
      email: dto.email.toLowerCase(),
      userId: userId ?? null,
      accessTokenHash: tokenHash(accessToken),
    });
    return {
      id: contact.id,
      status: contact.status,
      ...(userId ? {} : { accessToken }),
      message: 'Đã gửi liên hệ thành công',
    };
  }

  async guestContact(id: string, accessToken: string) {
    const contact = await this.contactQuery()
      .where('c.id = :id AND c.accessTokenHash = :hash', {
        id,
        hash: tokenHash(accessToken),
      })
      .getOne();
    if (!contact || contact.userId)
      throw new UnauthorizedException('Token xem liên hệ không hợp lệ');
    return this.contactRow(contact);
  }

  async myContacts(userId: string, page: number, limit: number) {
    const [items, total] = await this.contacts.findAndCount({
      where: { userId },
      order: { createdAt: 'DESC', id: 'ASC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return toPage(
      items.map((item) => this.contactRow(item)),
      total,
      { page, limit },
    );
  }

  async myContact(userId: string, id: string) {
    const contact = await this.contactQuery()
      .where('c.id = :id AND c.userId = :userId', { id, userId })
      .getOne();
    if (!contact) throw new NotFoundException('Không tìm thấy liên hệ');
    return this.contactRow(contact);
  }

  private contactRow(contact: ContactMessage) {
    return {
      id: contact.id,
      userId: contact.userId,
      name: contact.name,
      email: contact.email,
      phone: contact.phone,
      subject: contact.subject,
      message: contact.message,
      status: contact.status,
      adminReply: contact.adminReply,
      repliedAt: contact.repliedAt,
      createdAt: contact.createdAt,
      updatedAt: contact.updatedAt,
      user: (
        contact as ContactMessage & { user?: { id: string; fullName: string } }
      ).user,
    };
  }

  async adminContacts(q: AdminContactQueryDto) {
    const qb = this.contactQuery();
    if (q.status) qb.andWhere('c.status = :status', { status: q.status });
    if (q.q?.trim()) {
      const term = `%${q.q.trim().replace(/[\\%_]/g, '\\$&')}%`;
      qb.andWhere(
        new Brackets((where) =>
          where
            .where('c.name ILIKE :term', { term })
            .orWhere('c.email::text ILIKE :term', { term })
            .orWhere('c.subject ILIKE :term', { term }),
        ),
      );
    }
    qb.orderBy('c.createdAt', q.sort === 'created_asc' ? 'ASC' : 'DESC')
      .addOrderBy('c.id', 'ASC')
      .skip(q.skip)
      .take(q.limit);
    const [items, total] = await qb.getManyAndCount();
    return toPage(
      items.map((item) => this.contactRow(item)),
      total,
      q,
    );
  }

  async adminContact(id: string) {
    const contact = await this.contactQuery()
      .where('c.id = :id', { id })
      .getOne();
    if (!contact) throw new NotFoundException('Không tìm thấy liên hệ');
    return this.contactRow(contact);
  }

  async contactStats() {
    const rows = (await this.contacts.manager.query(
      'select status, count(*)::int as n from contact_messages group by status',
    )) as { status: ContactMessageStatus; n: number }[];
    const count = (status: ContactMessageStatus) =>
      rows.find((r) => r.status === status)?.n ?? 0;
    return {
      total: rows.reduce((sum, r) => sum + r.n, 0),
      new: count(ContactMessageStatus.New),
      inProgress: count(ContactMessageStatus.InProgress),
      replied: count(ContactMessageStatus.Replied),
      closed: count(ContactMessageStatus.Closed),
    };
  }

  /** Khóa dòng rồi mới kiểm tra: trả lời và đổi trạng thái cùng lúc không để lại cặp mâu thuẫn. */
  private async changeContact(
    id: string,
    change: (contact: ContactMessage) => Partial<ContactMessage>,
  ) {
    const previousStatus = await this.contacts.manager.transaction(
      async (em) => {
        const contacts = em.getRepository(ContactMessage);
        const contact = await contacts.findOne({
          where: { id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!contact) throw new NotFoundException('Không tìm thấy liên hệ');
        const patch = change(contact);
        await contacts.update(id, {
          status: patch.status,
          adminReply: patch.adminReply,
          repliedById: patch.repliedById,
          repliedAt: patch.repliedAt,
        });
        return contact.status;
      },
    );
    return { previousStatus, contact: await this.adminContact(id) };
  }

  updateContactStatus(id: string, dto: UpdateContactStatusDto) {
    return this.changeContact(id, (contact) => {
      const allowed =
        CONTACT_STATUSES[contact.adminReply ? 'answered' : 'unanswered'];
      if (!allowed.includes(dto.status)) {
        throw validationError(
          'status',
          contact.adminReply
            ? 'Tin đã được trả lời nên chỉ có thể là replied hoặc closed'
            : 'Tin chưa được trả lời nên không thể là replied',
        );
      }
      return { status: dto.status };
    });
  }

  replyContact(id: string, dto: ReplyContactDto, adminId: string) {
    return this.changeContact(id, (contact) => {
      if (contact.status === ContactMessageStatus.Closed) {
        throw new ConflictException(
          'Liên hệ đã đóng, mở lại trước khi trả lời',
        );
      }
      return {
        adminReply: dto.reply.trim(),
        repliedById: adminId,
        repliedAt: new Date(),
        status: ContactMessageStatus.Replied,
      };
    });
  }

  async subscribe(email: string) {
    const normalizedEmail = email.trim().toLowerCase();
    const unsubscribeToken = randomBytes(32).toString('base64url');
    await this.subscribers.upsert(
      {
        email: normalizedEmail,
        status: NewsletterStatus.Active,
        unsubscribeTokenHash: tokenHash(unsubscribeToken),
        subscribedAt: new Date(),
        unsubscribedAt: null,
      },
      ['email'],
    );
    return {
      email: normalizedEmail,
      status: NewsletterStatus.Active,
      unsubscribeToken,
    };
  }

  async unsubscribe(token: string) {
    const subscriber = await this.subscribers
      .createQueryBuilder('s')
      .addSelect('s.unsubscribeTokenHash')
      .where('s.unsubscribeTokenHash = :hash', { hash: tokenHash(token) })
      .getOne();
    if (!subscriber)
      throw new UnauthorizedException('Token hủy đăng ký không hợp lệ');
    if (subscriber.status === NewsletterStatus.Unsubscribed) {
      return { email: subscriber.email, status: subscriber.status };
    }
    await this.subscribers.update(subscriber.id, {
      status: NewsletterStatus.Unsubscribed,
      unsubscribedAt: new Date(),
    });
    return { email: subscriber.email, status: NewsletterStatus.Unsubscribed };
  }
}
