import { ConflictException, HttpException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { toPage } from '../../common/dto/page.dto';
import { parseSort } from '../../common/dto/sort';
import { validationError } from '../../common/errors';
import { ContentStatus, Review } from '../../entities';
import { MailService } from '../../mail/mail.service';
import { escapeLike } from '../admin.util';
import { AdminReviewQueryDto, BulkReviewActionDto, UpdateReviewStatusDto } from './admin-reviews.dto';

const REVIEW_SORTS = { created: 'r.createdAt', rating: 'r.rating' };

/** Lý do cụ thể cho một id lỗi trong thao tác hàng loạt (ưu tiên `details` của lỗi validate). */
function failureReason(error: unknown): string {
  if (!(error instanceof HttpException)) return 'Lỗi không xác định';
  const body = error.getResponse() as string | { details?: { message: string }[] };
  const details = typeof body === 'string' ? undefined : body.details?.map((d) => d.message).join('; ');
  return details || error.message;
}

/** A05 — duyệt đánh giá sách. */
@Injectable()
export class AdminReviewsService {
  constructor(
    @InjectRepository(Review) private readonly reviews: Repository<Review>,
    private readonly mail: MailService,
  ) {}

  async stats() {
    const rows = (await this.reviews.manager.query(
      'select status, count(*)::int as n from reviews group by status',
    )) as { status: ContentStatus; n: number }[];
    const counts: Record<ContentStatus, number> = {
      [ContentStatus.Pending]: 0,
      [ContentStatus.Approved]: 0,
      [ContentStatus.Rejected]: 0,
    };
    let total = 0;
    for (const r of rows) {
      counts[r.status] = r.n;
      total += r.n;
    }
    return { total, pending: counts.pending, approved: counts.approved, rejected: counts.rejected };
  }

  /** `withDeleted`: review của sách (hoặc tài khoản) đã xóa mềm vẫn phải đọc được, join không được bỏ trống. */
  private baseQuery() {
    return this.reviews
      .createQueryBuilder('r')
      .withDeleted()
      .leftJoinAndSelect('r.book', 'b')
      .leftJoinAndSelect('r.user', 'u')
      .leftJoinAndSelect('r.reviewedBy', 'rb');
  }

  async list(q: AdminReviewQueryDto) {
    const qb = this.baseQuery();
    if (q.status) qb.andWhere('r.status = :status', { status: q.status });
    if (q.rating) qb.andWhere('r.rating = :rating', { rating: q.rating });
    if (q.bookId) qb.andWhere('r.bookId = :bookId', { bookId: q.bookId });
    if (q.q?.trim()) {
      const kw = `%${escapeLike(q.q.trim())}%`;
      qb.andWhere(
        new Brackets((w) => {
          w.where('public.f_unaccent(b.title) ILIKE public.f_unaccent(:kw)', { kw })
            .orWhere('public.f_unaccent(r.title) ILIKE public.f_unaccent(:kw)', { kw })
            .orWhere('public.f_unaccent(u.full_name) ILIKE public.f_unaccent(:kw)', { kw })
            .orWhere('u.email ILIKE :kw', { kw });
        }),
      );
    }
    const order = parseSort(q.sort, REVIEW_SORTS, { column: 'r.createdAt', dir: 'DESC' });
    qb.orderBy(order.column, order.dir);
    // Cùng số sao thì mới nhất trước.
    if (order.column !== REVIEW_SORTS.created) qb.addOrderBy(REVIEW_SORTS.created, 'DESC');
    qb.addOrderBy('r.id', 'ASC').skip(q.skip).take(q.limit);
    const [rows, total] = await qb.getManyAndCount();
    return toPage(rows.map((r) => this.toRow(r)), total, q);
  }

  async detail(id: string) {
    const r = await this.baseQuery().where('r.id = :id', { id }).getOne();
    if (!r) throw new NotFoundException('Không tìm thấy đánh giá');
    return this.toRow(r);
  }

  private async getOrFail(id: string) {
    const r = await this.reviews.findOne({ where: { id }, relations: { book: true, user: true }, withDeleted: true });
    if (!r) throw new NotFoundException('Không tìm thấy đánh giá');
    return r;
  }

  /**
   * UPDATE có điều kiện `status = <cũ>`: hai admin xử lý cùng lúc thì chỉ một người thắng (người kia 409).
   * `previousStatus` dành cho audit `old_values`.
   */
  async setStatus(id: string, dto: UpdateReviewStatusDto, adminId: string) {
    const r = await this.getOrFail(id);
    if (dto.status === ContentStatus.Rejected && !dto.rejectReason?.trim()) {
      throw validationError('rejectReason', 'Bắt buộc nhập lý do khi từ chối');
    }
    if (r.status === dto.status) {
      throw validationError('status', `Đánh giá đã ở trạng thái ${r.status}`);
    }
    const rejectReason = dto.status === ContentStatus.Rejected ? (dto.rejectReason as string).trim() : null;
    await this.reviews.manager.transaction(async (em) => {
      // Khóa sách trước: trigger tính lại rating_avg/rating_count chạy bằng snapshot lấy TRƯỚC khi chờ khóa,
      // nên hai review của cùng một sách duyệt song song sẽ đếm thiếu nếu không xếp hàng ở đây.
      await em.query('select id from books where id = $1 for no key update', [r.bookId]);
      const result = await em
        .getRepository(Review)
        .update({ id, status: r.status }, { status: dto.status, rejectReason, reviewedById: adminId, reviewedAt: new Date() });
      if (!result.affected) {
        throw new ConflictException('Đánh giá vừa được người khác xử lý, tải lại và thử lại');
      }
    });
    if (dto.status === ContentStatus.Rejected) {
      try {
        await this.mail.send('review-rejected', r.user.email, {
          bookTitle: r.book.title,
          reason: rejectReason as string,
        });
      } catch {
        // Email lỗi không làm hỏng thao tác duyệt.
      }
    }
    return { previousStatus: r.status, review: await this.detail(id) };
  }

  async bulkAction(dto: BulkReviewActionDto, adminId: string) {
    if (dto.action === 'reject' && !dto.rejectReason?.trim()) {
      throw validationError('rejectReason', 'Bắt buộc nhập lý do khi từ chối');
    }
    const status = dto.action === 'approve' ? ContentStatus.Approved : ContentStatus.Rejected;
    const failed: { id: string; reason: string }[] = [];
    let succeeded = 0;
    for (const id of new Set(dto.ids)) {
      try {
        await this.setStatus(id, { status, rejectReason: dto.rejectReason }, adminId);
        succeeded += 1;
      } catch (e) {
        failed.push({ id, reason: failureReason(e) });
      }
    }
    return { succeeded, failed };
  }

  private toRow(r: Review) {
    return {
      id: r.id,
      rating: r.rating,
      title: r.title,
      content: r.content,
      imageUrls: r.imageUrls,
      isVerifiedPurchase: r.isVerifiedPurchase,
      status: r.status,
      rejectReason: r.rejectReason,
      book: { id: r.book.id, title: r.book.title, slug: r.book.slug, coverUrl: r.book.coverUrl },
      user: { id: r.user.id, fullName: r.user.fullName, email: r.user.email },
      reviewedAt: r.reviewedAt,
      reviewedByName: r.reviewedBy?.fullName ?? null,
      createdAt: r.createdAt,
    };
  }
}
