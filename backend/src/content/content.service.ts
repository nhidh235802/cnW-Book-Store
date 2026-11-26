import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'node:crypto';
import { Brackets, Repository } from 'typeorm';
import { toPage } from '../common/dto/page.dto';
import {
  BlogPost,
  BlogPostStatus,
  Book,
  BookStatus,
  ContentStatus,
  ContactMessage,
  ContactMessageStatus,
  NewsletterStatus,
  NewsletterSubscriber,
  OrderStatus,
  Review,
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
import { WriteReviewDto } from './review.dto';

const tokenHash = (token: string) =>
  createHash('sha256').update(token).digest('hex');

@Injectable()
export class ContentService {
  constructor(
    @InjectRepository(BlogPost) private readonly posts: Repository<BlogPost>,
    @InjectRepository(Book) private readonly books: Repository<Book>,
    @InjectRepository(Review) private readonly reviews: Repository<Review>,
    @InjectRepository(SavedArticle)
    private readonly saved: Repository<SavedArticle>,
    @InjectRepository(StaticPage)
    private readonly pages: Repository<StaticPage>,
    @InjectRepository(ContactMessage)
    private readonly contacts: Repository<ContactMessage>,
    @InjectRepository(NewsletterSubscriber)
    private readonly subscribers: Repository<NewsletterSubscriber>,
  ) {}

  async createReview(slug: string, dto: WriteReviewDto, userId: string) {
    const book = await this.books.findOne({
      where: { slug, status: BookStatus.Active },
    });
    if (!book) throw new NotFoundException('Không tìm thấy sách');
    const [{ verified }] = (await this.reviews.manager.query(
      `select exists (
         select 1 from order_items oi
         join orders o on o.id = oi.order_id
         where oi.book_id = $1 and o.user_id = $2 and o.status in ($3, $4)
       ) as verified`,
      [book.id, userId, OrderStatus.Delivered, OrderStatus.Completed],
    )) as { verified: boolean }[];
    try {
      const review = await this.reviews.save({
        userId,
        bookId: book.id,
        rating: dto.rating,
        title: dto.title?.trim() || null,
        content: dto.content?.trim() || null,
        imageUrls: dto.imageUrls ?? null,
        isVerifiedPurchase: verified,
        status: ContentStatus.Pending,
      });
      return {
        id: review.id,
        bookId: review.bookId,
        rating: review.rating,
        title: review.title,
        content: review.content,
        imageUrls: review.imageUrls ?? [],
        isVerifiedPurchase: review.isVerifiedPurchase,
        status: review.status,
        createdAt: review.createdAt,
      };
    } catch (error) {
      if (
        (error as { driverError?: { code?: string } }).driverError?.code ===
        '23505'
      ) {
        throw new ConflictException('Bạn đã gửi review cho sách này');
      }
      throw error;
    }
  }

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
    if (options.popular)
      qb.orderBy('p.viewCount', 'DESC').addOrderBy('p.publishedAt', 'DESC');
    else qb.orderBy('p.publishedAt', 'DESC');
    qb.addOrderBy('p.id', 'ASC').skip(q.skip).take(q.limit);
    const [items, total] = await qb.getManyAndCount();
    return toPage(
      items.map((p) =>
        this.blogRow(
          p,
          (p as BlogPost & { author?: { id: string; fullName: string } })
            .author,
        ),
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

  async publicPost(slug: string) {
    const post = await this.blogQuery()
      .where('p.slug = :slug AND p.status = :status', {
        slug,
        status: BlogPostStatus.Published,
      })
      .getOne();
    if (!post) throw new NotFoundException('Không tìm thấy bài viết');
    await this.posts.increment({ id: post.id }, 'viewCount', 1);
    const refreshed = await this.blogQuery()
      .where('p.id = :id', { id: post.id })
      .getOneOrFail();
    const author = (
      refreshed as BlogPost & { author?: { id: string; fullName: string } }
    ).author;
    return this.blogRow(refreshed, author);
  }

  async adminPosts(q: AdminBlogListQueryDto) {
    return this.listPosts(q, { admin: true });
  }

  async adminPost(id: string) {
    const post = await this.blogQuery().where('p.id = :id', { id }).getOne();
    if (!post) throw new NotFoundException('Không tìm thấy bài viết');
    return this.blogRow(
      post,
      (post as BlogPost & { author?: { id: string; fullName: string } }).author,
    );
  }

  private async savePost(post: Partial<BlogPost>) {
    try {
      return await this.posts.save(post);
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
    const saved = await this.savePost({
      ...dto,
      authorId: adminId,
      status,
      publishedAt: status === BlogPostStatus.Published ? new Date() : null,
      tags: dto.tags?.map((tag) => tag.trim()).filter(Boolean) ?? [],
    });
    return this.adminPost(saved.id);
  }

  async updatePost(id: string, dto: UpdateBlogPostDto) {
    const old = await this.posts.findOne({ where: { id } });
    if (!old) throw new NotFoundException('Không tìm thấy bài viết');
    const status = dto.status ?? old.status;
    const publishedAt =
      status === BlogPostStatus.Published
        ? old.status === BlogPostStatus.Published
          ? (old.publishedAt ?? new Date())
          : new Date()
        : null;
    await this.savePost({
      ...old,
      ...dto,
      id,
      status,
      publishedAt,
      tags: dto.tags?.map((tag) => tag.trim()).filter(Boolean) ?? old.tags,
    });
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
      .where('s.userId = :userId', { userId })
      .andWhere('p.status = :status', { status: BlogPostStatus.Published })
      .orderBy('s.createdAt', 'DESC')
      .addOrderBy('s.postId', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);
    const [rows, total] = await qb.getManyAndCount();
    return toPage(
      rows.map((r) => ({ savedAt: r.createdAt, post: this.blogRow(r.post) })),
      total,
      { page, limit },
    );
  }

  async saveArticle(userId: string, postId: string) {
    const post = await this.posts.findOne({
      where: { id: postId, status: BlogPostStatus.Published },
    });
    if (!post) throw new NotFoundException('Không tìm thấy bài viết');
    await this.saved.upsert({ userId, postId }, ['userId', 'postId']);
    return { postId, saved: true };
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
      order: { createdAt: 'DESC' },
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
    qb.orderBy('c.createdAt', 'DESC')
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

  async updateContactStatus(id: string, dto: UpdateContactStatusDto) {
    const contact = await this.contacts.findOne({ where: { id } });
    if (!contact) throw new NotFoundException('Không tìm thấy liên hệ');
    await this.contacts.update(id, { status: dto.status });
    return this.adminContact(id);
  }

  async replyContact(id: string, dto: ReplyContactDto, adminId: string) {
    const contact = await this.contacts.findOne({ where: { id } });
    if (!contact) throw new NotFoundException('Không tìm thấy liên hệ');
    if (contact.status === ContactMessageStatus.Closed) {
      throw new ForbiddenException('Không thể trả lời liên hệ đã đóng');
    }
    await this.contacts.update(id, {
      adminReply: dto.reply.trim(),
      repliedById: adminId,
      repliedAt: new Date(),
      status: ContactMessageStatus.Replied,
    });
    return this.adminContact(id);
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
