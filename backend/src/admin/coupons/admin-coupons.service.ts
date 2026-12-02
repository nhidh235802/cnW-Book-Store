import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { toPage } from '../../common/dto/page.dto';
import { parseSort } from '../../common/dto/sort';
import { validationError } from '../../common/errors';
import { Coupon, DiscountType } from '../../entities';
import { escapeLike } from '../admin.util';
import { AdminCouponQueryDto, CouponState, SaveCouponDto } from './admin-coupons.dto';

const COUPON_SORTS = {
  created: 'c.createdAt',
  updated: 'c.updatedAt',
  code: 'c.code',
  starts: 'c.startsAt',
  ends: 'c.endsAt',
  used: 'c.usedCount',
};

/** A02 — Mã giảm giá. Trạng thái (`state`) là dẫn xuất, không lưu DB. */
@Injectable()
export class AdminCouponsService {
  constructor(@InjectRepository(Coupon) private readonly coupons: Repository<Coupon>) {}

  couponState(c: Pick<Coupon, 'isActive' | 'startsAt' | 'endsAt'>): CouponState {
    if (!c.isActive) return 'disabled';
    const now = Date.now();
    if (now < new Date(c.startsAt).getTime()) return 'scheduled';
    if (now > new Date(c.endsAt).getTime()) return 'expired';
    return 'active';
  }

  async stats() {
    const [row] = (await this.coupons.manager.query(
      `select
         count(*)::int as total,
         count(*) filter (where is_active and now() >= starts_at and now() <= ends_at)::int as active,
         count(*) filter (where is_active and now() < starts_at)::int as scheduled,
         count(*) filter (where is_active and now() > ends_at)::int as expired,
         count(*) filter (where not is_active)::int as disabled
       from coupons`,
    )) as { total: number; active: number; scheduled: number; expired: number; disabled: number }[];
    return row;
  }

  async list(q: AdminCouponQueryDto) {
    const qb = this.coupons.createQueryBuilder('c');
    if (q.q?.trim()) {
      qb.andWhere('(c.code ILIKE :kw OR public.f_unaccent(c.description) ILIKE public.f_unaccent(:kw))', {
        kw: `%${escapeLike(q.q.trim())}%`,
      });
    }
    if (q.discountType) qb.andWhere('c.discountType = :dt', { dt: q.discountType });
    if (q.state) {
      const stateSql: Record<CouponState, string> = {
        disabled: 'not c.is_active',
        scheduled: 'c.is_active and now() < c.starts_at',
        expired: 'c.is_active and now() > c.ends_at',
        active: 'c.is_active and now() >= c.starts_at and now() <= c.ends_at',
      };
      qb.andWhere(stateSql[q.state]);
    }
    const order = parseSort(q.sort, COUPON_SORTS, { column: 'c.createdAt', dir: 'DESC' });
    qb.orderBy(order.column, order.dir).addOrderBy('c.id', 'ASC').skip(q.skip).take(q.limit);
    const [rows, total] = await qb.getManyAndCount();
    return toPage(rows.map((c) => this.toRow(c)), total, q);
  }

  async detail(id: string) {
    const c = await this.coupons.findOneBy({ id });
    if (!c) throw new NotFoundException('Không tìm thấy coupon');
    return this.toRow(c);
  }

  private validate(dto: SaveCouponDto) {
    if (dto.discountType === DiscountType.Percent && dto.discountValue > 100) {
      throw validationError('discountValue', 'Giảm theo phần trăm tối đa 100');
    }
    if (dto.discountType === DiscountType.Fixed && dto.maxDiscount != null) {
      throw validationError('maxDiscount', 'maxDiscount chỉ dùng với discountType=percent');
    }
    if (new Date(dto.endsAt).getTime() <= new Date(dto.startsAt).getTime()) {
      throw validationError('endsAt', 'endsAt phải sau startsAt');
    }
  }

  async create(dto: SaveCouponDto, adminId: string) {
    this.validate(dto);
    if (await this.coupons.existsBy({ code: dto.code })) {
      throw new ConflictException('Mã coupon đã tồn tại');
    }
    const c = await this.coupons.save({
      code: dto.code,
      description: dto.description ?? null,
      discountType: dto.discountType,
      discountValue: dto.discountValue,
      maxDiscount: dto.discountType === DiscountType.Percent ? dto.maxDiscount ?? null : null,
      minOrderAmount: dto.minOrderAmount ?? 0,
      paymentMethod: dto.paymentMethod ?? null,
      startsAt: new Date(dto.startsAt),
      endsAt: new Date(dto.endsAt),
      usageLimit: dto.usageLimit ?? null,
      perUserLimit: dto.perUserLimit ?? 1,
      isActive: dto.isActive ?? true,
      createdById: adminId,
    });
    return c.id;
  }

  /**
   * Chạy `work` trong một transaction đã khóa dòng coupon (cùng kiểu khóa checkout dùng khi trừ lượt), nên
   * `usedCount` đọc được không thể đổi trước khi ghi xong.
   */
  private withLocked<T>(id: string, work: (c: Coupon, repo: Repository<Coupon>) => Promise<T>): Promise<T> {
    return this.coupons.manager.transaction(async (em) => {
      const repo = em.getRepository(Coupon);
      const c = await repo.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!c) throw new NotFoundException('Không tìm thấy coupon');
      return work(c, repo);
    });
  }

  /** Trả bản trước khi sửa để ghi audit. */
  async update(id: string, dto: SaveCouponDto) {
    this.validate(dto);
    return this.withLocked(id, async (c, repo) => {
      if (c.usedCount > 0) {
        if (dto.code !== c.code || dto.discountType !== c.discountType || dto.discountValue !== c.discountValue) {
          throw new ConflictException('Coupon đã có lượt dùng, không đổi được code/loại/giá trị giảm');
        }
      } else if (dto.code !== c.code && (await repo.existsBy({ code: dto.code }))) {
        throw new ConflictException('Mã coupon đã tồn tại');
      }
      if (dto.usageLimit != null && dto.usageLimit < c.usedCount) {
        throw validationError('usageLimit', `usageLimit phải ≥ số lượt đã dùng (${c.usedCount})`);
      }

      await repo.update(id, {
        code: dto.code,
        description: dto.description ?? null,
        discountType: dto.discountType,
        discountValue: dto.discountValue,
        maxDiscount: dto.discountType === DiscountType.Percent ? dto.maxDiscount ?? null : null,
        minOrderAmount: dto.minOrderAmount ?? 0,
        paymentMethod: dto.paymentMethod ?? null,
        startsAt: new Date(dto.startsAt),
        endsAt: new Date(dto.endsAt),
        usageLimit: dto.usageLimit ?? null,
        perUserLimit: dto.perUserLimit ?? 1,
        isActive: dto.isActive ?? c.isActive,
      });
      return this.toRow(c);
    });
  }

  async setStatus(id: string, isActive: boolean) {
    return this.withLocked(id, async (c, repo) => {
      await repo.update(id, { isActive });
      return { previousIsActive: c.isActive };
    });
  }

  async remove(id: string) {
    const c = await this.coupons.findOneBy({ id });
    if (!c) throw new NotFoundException('Không tìm thấy coupon');
    const inUse = 'Coupon đã có lượt dùng, không xóa được (hãy tắt coupon thay vì xóa)';
    if (c.usedCount > 0) throw new ConflictException(inUse);
    // used_count giảm về 0 khi đơn banking tự hủy, nhưng orders.coupon_id và coupon_usages vẫn
    // tham chiếu coupon (FK không cascade) — kiểm tra thẳng hai bảng này.
    const [{ n }] = (await this.coupons.manager.query(
      `select (select count(*) from orders where coupon_id = $1)
            + (select count(*) from coupon_usages where coupon_id = $1) as n`,
      [id],
    )) as [{ n: string }];
    if (Number(n) > 0) throw new ConflictException(inUse);
    try {
      await this.coupons.delete(id);
    } catch (e) {
      // Có đơn dùng coupon ngay giữa lúc kiểm tra và xóa: FK violation (23503) → 409 thay vì 500.
      if (e instanceof QueryFailedError && (e.driverError as { code?: string })?.code === '23503') {
        throw new ConflictException(inUse);
      }
      throw e;
    }
    return this.toRow(c);
  }

  private toRow(c: Coupon) {
    return {
      id: c.id,
      code: c.code,
      description: c.description,
      discountType: c.discountType,
      discountValue: c.discountValue,
      maxDiscount: c.maxDiscount,
      minOrderAmount: c.minOrderAmount,
      paymentMethod: c.paymentMethod,
      startsAt: c.startsAt,
      endsAt: c.endsAt,
      usageLimit: c.usageLimit,
      perUserLimit: c.perUserLimit,
      usedCount: c.usedCount,
      isActive: c.isActive,
      state: this.couponState(c),
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    };
  }
}
