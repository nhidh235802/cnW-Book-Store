import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ComplaintStatus, ContactMessageStatus, ContentStatus, OrderStatus, ReturnStatus } from '../../entities';

/**
 * Chuông thông báo admin: đếm việc đang chờ xử lý, suy ra từ dữ liệu hiện có
 * (không có bảng thông báo, không có trạng thái đã đọc).
 */
@Injectable()
export class AdminNotificationsService {
  constructor(private readonly db: DataSource) {}

  /** Mỗi số khớp với tab tương ứng trên màn hình danh sách (cùng điều kiện với các API `stats`). */
  async pending() {
    const [counts] = (await this.db.query(
      `select
         (select count(*)::int from return_requests where status = $1)  as "returnRequests",
         (select count(*)::int from complaints where status = $2)       as "complaints",
         (select count(*)::int from contact_messages where status = $3) as "contactMessages",
         (select count(*)::int from reviews where status = $4)          as "reviews",
         (select count(*)::int from orders where status = $5)           as "orders"`,
      [
        ReturnStatus.Requested,
        ComplaintStatus.New,
        ContactMessageStatus.New,
        ContentStatus.Pending,
        OrderStatus.PendingConfirmation,
      ],
    )) as [Record<'returnRequests' | 'complaints' | 'contactMessages' | 'reviews' | 'orders', number>];
    return { ...counts, total: Object.values(counts).reduce((sum, n) => sum + n, 0) };
  }
}
