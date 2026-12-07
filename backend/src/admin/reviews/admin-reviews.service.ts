import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { toPage } from '../../common/dto/page.dto';
import { parseSort } from '../../common/dto/sort';
import { Review } from '../../entities';
import { escapeLike } from '../admin.util';
import { AdminReviewQueryDto } from './admin-reviews.dto';

const REVIEW_SORTS = { created: 'r.createdAt', rating: 'r.rating' };

/** Danh sách chỉ đọc để admin tra cứu review; review được công khai ngay khi tạo. */
@Injectable()
export class AdminReviewsService {
  constructor(@InjectRepository(Review) private readonly reviews: Repository<Review>) {}

  async stats() {
    return { total: await this.reviews.count() };
  }

  /** Review của sách đã xóa mềm vẫn hiển thị trong phần tra cứu admin. */
  private baseQuery() {
    return this.reviews
      .createQueryBuilder('r')
      .withDeleted()
      .leftJoinAndSelect('r.book', 'b')
      .leftJoinAndSelect('r.user', 'u');
  }

  async list(q: AdminReviewQueryDto) {
    const qb = this.baseQuery();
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

  private toRow(r: Review) {
    return {
      id: r.id,
      rating: r.rating,
      title: r.title,
      content: r.content,
      imageUrls: r.imageUrls,
      isVerifiedPurchase: r.isVerifiedPurchase,
      book: { id: r.book.id, title: r.book.title, slug: r.book.slug, coverUrl: r.book.coverUrl },
      user: { id: r.user.id, fullName: r.user.fullName, email: r.user.email },
      createdAt: r.createdAt,
    };
  }
}