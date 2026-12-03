import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, QueryFailedError } from 'typeorm';
import {
  Book,
  BookStatus,
  Complaint,
  ComplaintStatus,
  ContentStatus,
  Favorite,
  Order,
  Review,
} from '../entities';
import { toPage } from '../common/dto/page.dto';
import { StorageService } from '../storage/storage.service';
import {
  ComplaintCreateDto,
  MemberComplaintsQueryDto,
  MemberPageDto,
  MemberReviewsQueryDto,
  ReviewCreateDto,
} from './member.dto';

@Injectable()
export class MemberContentService {
  constructor(
    private readonly db: DataSource,
    private readonly storage: StorageService,
  ) {}
  async favorites(userId: string, q: MemberPageDto) {
    const [rows, total] = await this.db
      .getRepository(Favorite)
      .createQueryBuilder('f')
      .innerJoinAndSelect('f.book', 'b', 'b.status = :active', {
        active: BookStatus.Active,
      })
      .where('f.userId = :userId', { userId })
      .orderBy('f.createdAt', q.sort === 'created_asc' ? 'ASC' : 'DESC')
      .addOrderBy('f.bookId', 'ASC')
      .skip(q.skip)
      .take(q.limit)
      .getManyAndCount();
    return toPage(
      rows.map(({ book: b, createdAt }) => ({
        bookId: b.id,
        createdAt,
        book: {
          id: b.id,
          slug: b.slug,
          title: b.title,
          coverUrl: b.coverUrl,
          price: b.price,
          salePrice: b.salePrice,
          stock: b.stock,
          ratingAvg: b.ratingAvg,
          ratingCount: b.ratingCount,
          favoriteCount: b.favoriteCount,
          isFavorited: true,
        },
      })),
      total,
      q,
    );
  }
  async favorite(userId: string, bookId: string, add: boolean) {
    return this.db.transaction(async (em) => {
      const books = em.getRepository(Book);
      const book = await books.findOne({
        where: { id: bookId },
        withDeleted: true,
        lock: { mode: 'pessimistic_write' },
      });
      if (add && (!book || book.deletedAt || book.status !== BookStatus.Active))
        throw new NotFoundException('Không tìm thấy sách');
      if (add)
        await em
          .getRepository(Favorite)
          .createQueryBuilder()
          .insert()
          .values({ userId, bookId })
          .orIgnore()
          .execute();
      else await em.getRepository(Favorite).delete({ userId, bookId });
      const updated = book
        ? await books.findOne({ where: { id: bookId }, withDeleted: true })
        : null;
      return {
        bookId,
        isFavorited: add,
        favoriteCount: updated?.favoriteCount ?? 0,
      };
    });
  }
  async createReview(userId: string, bookId: string, dto: ReviewCreateDto) {
    await this.storage.assertOwnedImages(
      'reviews',
      userId,
      dto.imageUrls ?? [],
    );
    try {
      const id = await this.db.transaction(async (em) => {
        const book = await em.getRepository(Book).findOne({
          where: { id: bookId, status: BookStatus.Active },
          lock: { mode: 'pessimistic_write' },
        });
        if (!book) throw new NotFoundException('Không tìm thấy sách');
        const [verified] = await em.query(
          `select exists(select 1 from orders o join order_items i on i.order_id=o.id where o.user_id=$1 and i.book_id=$2 and o.status in ('delivered','completed')) as value`,
          [userId, bookId],
        );
        const r = await em.getRepository(Review).save(
          em.getRepository(Review).create({
            ...dto,
            imageUrls: dto.imageUrls ?? [],
            userId,
            bookId,
            isVerifiedPurchase: verified.value,
            status: ContentStatus.Pending,
          }),
        );
        return r.id;
      });
      return this.review(userId, id);
    } catch (e) {
      if (
        e instanceof QueryFailedError &&
        (e.driverError as { code?: string }).code === '23505'
      )
        throw new ConflictException('Bạn đã viết review cho sách này');
      throw e;
    }
  }
  async reviews(userId: string, q: MemberReviewsQueryDto) {
    const [rows, total] = await this.db.getRepository(Review).findAndCount({
      where: {
        userId,
        ...(q.status ? { status: q.status } : {}),
        ...(q.bookId ? { bookId: q.bookId } : {}),
      },
      relations: { book: true },
      // Sách đã xóa mềm vẫn phải hiện tên trong danh sách của người viết.
      withDeleted: true,
      order: {
        createdAt: q.sort === 'created_asc' ? 'ASC' : 'DESC',
        id: 'ASC',
      },
      skip: q.skip,
      take: q.limit,
    });
    return toPage(
      rows.map((r) => this.reviewView(r)),
      total,
      q,
    );
  }
  async review(userId: string, id: string) {
    const r = await this.db
      .getRepository(Review)
      .findOne({
        where: { id, userId },
        relations: { book: true },
        withDeleted: true,
      });
    if (!r) throw new NotFoundException('Không tìm thấy review');
    return this.reviewView(r);
  }
  private reviewView(r: Review) {
    return {
      id: r.id,
      bookId: r.bookId,
      bookTitle: r.book?.title ?? null,
      bookSlug:
        r.book?.status === BookStatus.Active && !r.book.deletedAt
          ? r.book.slug
          : null,
      rating: r.rating,
      title: r.title,
      content: r.content,
      imageUrls: r.imageUrls ?? [],
      isVerifiedPurchase: r.isVerifiedPurchase,
      status: r.status,
      rejectReason: r.rejectReason,
      createdAt: r.createdAt,
    };
  }
  async createComplaint(userId: string, dto: ComplaintCreateDto) {
    if (
      dto.orderId &&
      !(await this.db
        .getRepository(Order)
        .existsBy({ id: dto.orderId, userId }))
    )
      throw new NotFoundException('Không tìm thấy đơn hàng');
    await this.storage.assertOwnedImages(
      'support-evidence',
      userId,
      dto.imageUrls ?? [],
    );
    const r = await this.db.getRepository(Complaint).save(
      this.db.getRepository(Complaint).create({
        ...dto,
        imageUrls: dto.imageUrls ?? [],
        userId,
        status: ComplaintStatus.New,
      }),
    );
    return this.complaint(userId, r.id);
  }
  async complaints(userId: string, q: MemberComplaintsQueryDto) {
    const [rows, total] = await this.db.getRepository(Complaint).findAndCount({
      where: {
        userId,
        ...(q.status ? { status: q.status } : {}),
        ...(q.type ? { type: q.type } : {}),
      },
      relations: { order: true },
      order: {
        createdAt: q.sort === 'created_asc' ? 'ASC' : 'DESC',
        id: 'ASC',
      },
      skip: q.skip,
      take: q.limit,
    });
    return toPage(
      rows.map((c) => ({
        id: c.id,
        code: c.code,
        orderId: c.orderId,
        orderCode: c.order?.code ?? null,
        type: c.type,
        subject: c.subject,
        status: c.status,
        createdAt: c.createdAt,
      })),
      total,
      q,
    );
  }
  async complaint(userId: string, id: string) {
    const c = await this.db
      .getRepository(Complaint)
      .findOne({ where: { id, userId }, relations: { order: true } });
    if (!c) throw new NotFoundException('Không tìm thấy khiếu nại');
    return {
      id: c.id,
      code: c.code,
      orderId: c.orderId,
      orderCode: c.order?.code ?? null,
      type: c.type,
      subject: c.subject,
      content: c.content,
      status: c.status,
      imageUrls: (await this.storage.availableEvidenceUrls(c.imageUrls)).urls,
      resolutionNote: c.resolutionNote,
      resolvedAt: c.resolvedAt,
      createdAt: c.createdAt,
    };
  }
}
