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
import { parseSort } from '../common/dto/sort';
import { validationError } from '../common/errors';
import {
  BlogPost,
  BlogPostStatus,
  ContactMessage,
  ContactMessageStatus,
  NewsletterStatus,
  NewsletterSubscriber,
  SavedArticle,
  StaticPage,
} from '../entities';
import {
  AdminBlogListQueryDto,
  AdminContactQueryDto,
  BlogListQueryDto,
  ContactMessageDto,
  ReplyContactDto,
  SaveBlogPostDto,
  SaveStaticPageDto,
  UpdateBlogPostDto,
  UpdateContactStatusDto,
  UpdateStaticPageDto,
} from './content.dto';
import { cleanBlogHtml, hasVisibleContent } from './sanitize';

const ADMIN_POST_SORTS = {
  created: 'p.createdAt',
  published: 'p.publishedAt',
  title: 'p.title',
  views: 'p.viewCount',
};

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

const cleanTags = (tags: string[]) =>
  tags.map((tag) => tag.trim()).filter(Boolean);

/** Làm sạch HTML trước khi lưu; không còn gì để hiển thị thì từ chối. */
function storedContent(html: string) {
  const content = cleanBlogHtml(html);
  if (!hasVisibleContent(content)) {
    throw validationError(
      'content',
      'Nội dung không còn gì sau khi bỏ script và thẻ không được phép',
    );
  }
  return content;
}

const tokenHash = (token: string) =>
  createHash('sha256').update(token).digest('hex');

@Injectable()
export class ContentService {
  constructor(
    @InjectRepository(BlogPost) private readonly posts: Repository<BlogPost>,
    @InjectRepository(SavedArticle)
    private readonly saved: Repository<SavedArticle>,
    @InjectRepository(StaticPage)
    private readonly pages: Repository<StaticPage>,
    @InjectRepository(ContactMessage)
    private readonly contacts: Repository<ContactMessage>,
    @InjectRepository(NewsletterSubscriber)
    private readonly subscribers: Repository<NewsletterSubscriber>,
  ) {}

  private blogQuery() {
    return this.posts
      .createQueryBuilder('p')
      .leftJoin('p.author', 'a')
      .addSelect(['a.id', 'a.fullName']);
  }

  private contactQuery() {
    return this.contacts
      .createQueryBuilder('c')
      .leftJoin('c.user', 'u')
      .addSelect(['u.id', 'u.fullName']);
  }

  private blogRow(post: BlogPost, author?: { id: string; fullName: string }) {
    return {
      id: post.id,
      author: author ?? undefined,
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt,
      content: post.content,
      coverImageUrl: post.coverImageUrl,
      topic: post.topic,
      tags: post.tags,
      status: post.status,
      isFeatured: post.isFeatured,
      viewCount: Number(post.viewCount),
      publishedAt: post.publishedAt,
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
    };
  }

  /** Dòng trả cho trang công khai: làm sạch lại, phòng bài được lưu trước khi có bước làm sạch. */
  private publicRow(post: BlogPost) {
    return {
      ...this.blogRow(post, post.author),
      content: cleanBlogHtml(post.content),
    };
  }

  private async listPosts(
    q: BlogListQueryDto,
    options: { featured?: boolean; popular?: boolean; admin?: boolean } = {},
  ) {
    const qb = this.blogQuery();
    if (!options.admin)
      qb.andWhere('p.status = :published', {
        published: BlogPostStatus.Published,
      });
    if (options.featured) qb.andWhere('p.isFeatured = true');
    if (q.topic) qb.andWhere('p.topic = :topic', { topic: q.topic });
    if (q.tag) qb.andWhere(':tag = ANY(p.tags)', { tag: q.tag });
    if (options.admin && q instanceof AdminBlogListQueryDto && q.status) {
      qb.andWhere('p.status = :status', { status: q.status });
    }
    if (options.admin && q instanceof AdminBlogListQueryDto && q.q?.trim()) {
      const term = `%${q.q.trim().replace(/[\\%_]/g, '\\$&')}%`;
      qb.andWhere(
        new Brackets((where) =>
          where
            .where('p.title ILIKE :term', { term })
            .orWhere('p.slug ILIKE :term', { term }),
        ),
      );
    }
    if (options.admin && q instanceof AdminBlogListQueryDto) {
      const order = parseSort(q.sort, ADMIN_POST_SORTS, {
        column: 'p.createdAt',
        dir: 'DESC',
      });
      qb.orderBy(order.column, order.dir, 'NULLS LAST');
    } else if (options.popular) {
      qb.orderBy('p.viewCount', 'DESC').addOrderBy('p.publishedAt', 'DESC');
    } else qb.orderBy('p.publishedAt', 'DESC');
    qb.addOrderBy('p.id', 'ASC').skip(q.skip).take(q.limit);
    const [items, total] = await qb.getManyAndCount();
    return toPage(
      items.map((p) =>
        options.admin ? this.blogRow(p, p.author) : this.publicRow(p),
      ),
      total,
      q,
    );
  }

  listPublished(q: BlogListQueryDto) {
    return this.listPosts(q);
  }

  listFeatured(q: BlogListQueryDto) {
    return this.listPosts(q, { featured: true });
  }

  listPopular(q: BlogListQueryDto) {
    return this.listPosts(q, { popular: true });
  }

  private async publishedPost(slug: string) {
    const post = await this.blogQuery()
      .where('p.slug = :slug AND p.status = :status', {
        slug,
        status: BlogPostStatus.Published,
      })
      .getOne();
    if (!post) throw new NotFoundException('Không tìm thấy bài viết');
    return post;
  }

  /** Không đếm lượt xem: storefront lưu đệm kết quả này, xem `recordView`. */
  async publicPost(slug: string) {
    return this.publicRow(await this.publishedPost(slug));
  }

  /** Trình duyệt gọi mỗi lần một người đọc mở bài. */
  async recordView(slug: string) {
    const post = await this.publishedPost(slug);
    await this.posts.increment({ id: post.id }, 'viewCount', 1);
    const { viewCount } = await this.posts.findOneByOrFail({ id: post.id });
    return { slug, viewCount: Number(viewCount) };
  }

  async postStats() {
    const rows = (await this.posts.manager.query(
      'select status, count(*)::int as n from blog_posts group by status',
    )) as { status: BlogPostStatus; n: number }[];
    const count = (status: BlogPostStatus) =>
      rows.find((r) => r.status === status)?.n ?? 0;
    return {
      total: rows.reduce((sum, r) => sum + r.n, 0),
      draft: count(BlogPostStatus.Draft),
      published: count(BlogPostStatus.Published),
      archived: count(BlogPostStatus.Archived),
    };
  }

  async adminPosts(q: AdminBlogListQueryDto) {
    return this.listPosts(q, { admin: true });
  }

  async adminPost(id: string) {
    const post = await this.blogQuery().where('p.id = :id', { id }).getOne();
    if (!post) throw new NotFoundException('Không tìm thấy bài viết');
    return this.blogRow(post, post.author);
  }

  private async uniqueSlug<T>(write: () => Promise<T>) {
    try {
      return await write();
    } catch (error) {
      if (
        (error as { driverError?: { code?: string } }).driverError?.code ===
        '23505'
      ) {
        throw new ConflictException('Slug bài viết đã tồn tại');
      }
      throw error;
    }
  }

  async createPost(dto: SaveBlogPostDto, adminId: string) {
    const status = dto.status ?? BlogPostStatus.Draft;
    const content = storedContent(dto.content);
    const saved = await this.uniqueSlug(() =>
      this.posts.save({
        ...dto,
        content,
        authorId: adminId,
        status,
        publishedAt: status === BlogPostStatus.Published ? new Date() : null,
        tags: cleanTags(dto.tags ?? []),
      }),
    );
    return this.adminPost(saved.id);
  }

  /**
   * Chỉ ghi những field được gửi: ghi lại cả bản ghi đã đọc sẽ đè mất `view_count`
   * của người đọc vừa mở bài.
   */
  async updatePost(id: string, dto: UpdateBlogPostDto) {
    const sent = Object.fromEntries(
      Object.entries(dto).filter(([, value]) => value !== undefined),
    ) as UpdateBlogPostDto;
    if (sent.content !== undefined) sent.content = storedContent(sent.content);
    if (sent.tags) sent.tags = cleanTags(sent.tags);

    await this.uniqueSlug(() =>
      this.posts.manager.transaction(async (em) => {
        const posts = em.getRepository(BlogPost);
        const old = await posts.findOne({
          where: { id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!old) throw new NotFoundException('Không tìm thấy bài viết');
        const status = sent.status ?? old.status;
        const publishedAt =
          status !== BlogPostStatus.Published
            ? null
            : old.status === BlogPostStatus.Published
              ? (old.publishedAt ?? new Date())
              : new Date();
        await posts.update(id, { ...sent, status, publishedAt });
      }),
    );
    return this.adminPost(id);
  }

  async deletePost(id: string) {
    const result = await this.posts.delete(id);
    if (!result.affected)
      throw new NotFoundException('Không tìm thấy bài viết');
    return { id, deleted: true };
  }

  async savedArticles(userId: string, page: number, limit: number) {
    const qb = this.saved
      .createQueryBuilder('s')
      .innerJoinAndSelect('s.post', 'p')
      .leftJoin('p.author', 'a')
      .addSelect(['a.id', 'a.fullName'])
      .where('s.userId = :userId', { userId })
      .andWhere('p.status = :status', { status: BlogPostStatus.Published })
      .orderBy('s.createdAt', 'DESC')
      .addOrderBy('s.postId', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);
    const [rows, total] = await qb.getManyAndCount();
    return toPage(
      rows.map((r) => ({ savedAt: r.createdAt, post: this.publicRow(r.post) })),
      total,
      { page, limit },
    );
  }

  async saveArticle(userId: string, postId: string) {
    const post = await this.posts.findOne({
      where: { id: postId, status: BlogPostStatus.Published },
    });
    if (!post) throw new NotFoundException('Không tìm thấy bài viết');
    await this.saved
      .createQueryBuilder()
      .insert()
      .values({ userId, postId })
      .orIgnore()
      .execute();
    return { postId, saved: true };
  }

  async savedState(userId: string, postId: string) {
    return { postId, saved: await this.saved.existsBy({ userId, postId }) };
  }

  async unsaveArticle(userId: string, postId: string) {
    const result = await this.saved.delete({ userId, postId });
    if (!result.affected) throw new NotFoundException('Bài viết chưa được lưu');
    return { postId, saved: false };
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
