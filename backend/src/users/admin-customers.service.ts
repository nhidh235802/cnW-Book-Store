import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { escapeLike } from '../admin/admin.util';
import { toUserProfile } from '../auth/auth.service';
import { toPage } from '../common/dto/page.dto';
import { parseSort } from '../common/dto/sort';
import { Order, OrderStatus, User, UserRole, UserStatus } from '../entities';
import { AdminCustomerQueryDto } from './dto/admin-customers.dto';

/** `spent`/`orders` sắp theo cột tính của truy vấn danh sách; `full_name` giữ tên cũ, `name` là tên ngắn. */
const CUSTOMER_SORTS = {
  created: 'u.createdAt',
  name: 'u.fullName',
  full_name: 'u.fullName',
  email: 'u.email',
  last_login: 'u.lastLoginAt',
  spent: 'total_spent',
  orders: 'order_count',
};

interface RawStats {
  u_id: string;
  order_count: number;
  completed_count: number;
  total_spent: string;
  last_order_at: Date | null;
}

/** Danh sách khách hàng kèm số liệu mua hàng (cùng cách tính với GET /admin/users/:id/stats). */
@Injectable()
export class AdminCustomersService {
  constructor(@InjectRepository(User) private readonly repo: Repository<User>) {}

  async list(q: AdminCustomerQueryDto) {
    const qb = this.repo
      .createQueryBuilder('u')
      .leftJoin(
        (sub) =>
          sub
            .select('o.user_id', 'user_id')
            .addSelect('count(*)::int', 'order_count')
            .addSelect('count(*) filter (where o.status = :completed)::int', 'completed_count')
            .addSelect('coalesce(sum(o.total_amount) filter (where o.status = :completed), 0)::bigint', 'total_spent')
            .addSelect('max(o.created_at)', 'last_order_at')
            .from(Order, 'o')
            .where('o.user_id is not null')
            .groupBy('o.user_id'),
        's',
        's.user_id = u.id',
      )
      .addSelect('coalesce(s.order_count, 0)', 'order_count')
      .addSelect('coalesce(s.completed_count, 0)', 'completed_count')
      .addSelect('coalesce(s.total_spent, 0)', 'total_spent')
      .addSelect('s.last_order_at', 'last_order_at')
      .where('u.role = :role', { role: UserRole.User })
      .setParameter('completed', OrderStatus.Completed);

    const keyword = q.keyword?.trim();
    if (keyword) {
      qb.andWhere(
        new Brackets((w) => {
          w.where('public.f_unaccent(u.full_name) ILIKE public.f_unaccent(:kw)')
            .orWhere('u.email ILIKE :kw')
            .orWhere('u.phone ILIKE :kw');
        }),
        { kw: `%${escapeLike(keyword)}%` },
      );
    }
    if (q.status) qb.andWhere('u.status = :status', { status: q.status });

    const order = parseSort(q.sort, CUSTOMER_SORTS, { column: 'u.createdAt', dir: 'DESC' });
    const total = await qb.getCount();
    // offset/limit (không skip/take): sắp theo cột tính cần SQL phẳng; join gộp theo user nên không nhân dòng.
    qb.orderBy(order.column, order.dir).addOrderBy('u.id', 'ASC').offset(q.skip).limit(q.limit);
    const { entities, raw } = await qb.getRawAndEntities<RawStats>();
    const stats = new Map(raw.map((row) => [row.u_id, row]));

    return toPage(
      entities.map((user) => {
        const row = stats.get(user.id) as RawStats;
        return {
          ...toUserProfile(user),
          lastLoginAt: user.lastLoginAt,
          orderCount: Number(row.order_count),
          completedCount: Number(row.completed_count),
          totalSpent: Number(row.total_spent),
          lastOrderAt: row.last_order_at,
        };
      }),
      total,
      q,
    );
  }

  /** Số khách theo trạng thái (cho các tab); không tính admin và tài khoản đã xóa mềm. */
  async stats() {
    const rows = await this.repo
      .createQueryBuilder('u')
      .select('u.status', 'status')
      .addSelect('count(*)::int', 'n')
      .where('u.role = :role', { role: UserRole.User })
      .groupBy('u.status')
      .getRawMany<{ status: UserStatus; n: number }>();
    const result = { total: 0, active: 0, unverified: 0, locked: 0 };
    for (const { status, n } of rows) {
      result[status] = n;
      result.total += n;
    }
    return result;
  }
}
