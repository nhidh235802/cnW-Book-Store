import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { toPage } from '../../common/dto/page.dto';
import { parseSort } from '../../common/dto/sort';
import { validationError } from '../../common/errors';
import {
  ActorType,
  OrderItem,
  OrderStatus,
  ReturnRequest,
  ReturnStatus,
  StockMovementRefType,
  StockMovementType,
} from '../../entities';
import { MailService } from '../../mail/mail.service';
import { StorageService } from '../../storage/storage.service';
import { escapeLike } from '../admin.util';
import { AdminReturnQueryDto, ReturnDecisionDto } from './admin-returns.dto';

const RETURN_SORTS = { created: 'r.createdAt' };

/** A07 — Yêu cầu trả hàng. */
@Injectable()
export class AdminReturnsService {
  constructor(
    @InjectRepository(ReturnRequest) private readonly returns: Repository<ReturnRequest>,
    private readonly db: DataSource,
    private readonly mail: MailService,
    private readonly storage: StorageService,
  ) {}

  private baseQuery() {
    return (
      this.returns
        .createQueryBuilder('r')
        // Tài khoản đã xóa mềm vẫn phải hiện: yêu cầu trả hàng của họ còn cần xử lý.
        .withDeleted()
        .leftJoinAndSelect('r.order', 'o')
        .leftJoinAndSelect('r.user', 'u')
    );
  }

  /** Số yêu cầu theo trạng thái, cho các tab. */
  async stats() {
    const rows = (await this.db.query(
      'select status, count(*)::int as n from return_requests group by status',
    )) as { status: ReturnStatus; n: number }[];
    const counts = Object.fromEntries(Object.values(ReturnStatus).map((s) => [s, 0])) as Record<ReturnStatus, number>;
    let total = 0;
    for (const r of rows) {
      counts[r.status] = r.n;
      total += r.n;
    }
    return { ...counts, total };
  }

  async list(q: AdminReturnQueryDto) {
    const qb = this.baseQuery();
    if (q.status) qb.andWhere('r.status = :status', { status: q.status });
    if (q.q?.trim()) qb.andWhere('o.code ILIKE :kw', { kw: `%${escapeLike(q.q.trim())}%` });
    const order = parseSort(q.sort, RETURN_SORTS, { column: 'r.createdAt', dir: 'DESC' });
    qb.orderBy(order.column, order.dir).addOrderBy('r.id', 'ASC').skip(q.skip).take(q.limit);
    const [rows, total] = await qb.getManyAndCount();
    return toPage(rows.map((r) => this.toRow(r)), total, q);
  }

  async detail(id: string) {
    const r = await this.baseQuery().where('r.id = :id', { id }).getOne();
    if (!r) throw new NotFoundException('Không tìm thấy yêu cầu trả hàng');
    const items = await this.db
      .getRepository(OrderItem)
      .find({ where: { orderId: r.orderId }, order: { bookId: 'ASC' } });
    const evidence = await this.storage.availableEvidenceUrls(r.imageUrls);
    return {
      ...this.toRow(r),
      imageUrls: evidence.urls,
      missingImages: evidence.missing,
      adminNote: r.adminNote,
      bankName: r.bankName,
      bankAccountNumber: r.bankAccountNumber,
      bankAccountName: r.bankAccountName,
      refundTransferredAt: r.refundTransferredAt,
      refundTransferNote: r.refundTransferNote,
      items: items.map((i) => ({
        bookId: i.bookId,
        title: i.titleSnapshot,
        coverUrl: i.coverSnapshot,
        unitPrice: i.unitPrice,
        quantity: i.quantity,
        lineTotal: i.lineTotal,
      })),
    };
  }

  async decide(id: string, dto: ReturnDecisionDto, adminId: string) {
    if (dto.decision === 'reject' && !dto.adminNote?.trim()) {
      throw validationError('adminNote', 'Bắt buộc nhập lý do khi từ chối');
    }

    type MailJob = { to: string; orderCode: string; approved: boolean; refundAmount?: number; note?: string };
    let mailJob: MailJob;

    try {
      mailJob = await this.db.transaction<MailJob>(async (em) => {
        const rows = (await em.query(
          'select * from return_requests where id = $1 for update',
          [id],
        )) as { id: string; status: ReturnStatus; order_id: string }[];
        if (!rows.length) throw new NotFoundException('Không tìm thấy yêu cầu trả hàng');
        if (rows[0].status !== ReturnStatus.Requested) {
          throw new ConflictException('Yêu cầu đã được xử lý, không thể đổi quyết định');
        }
        const orderId = rows[0].order_id;

        const r = await em
          .getRepository(ReturnRequest)
          .findOne({ where: { id }, relations: { order: true, user: true }, withDeleted: true });
        if (!r) throw new NotFoundException('Không tìm thấy yêu cầu trả hàng');

        if (dto.decision === 'reject') {
          await em.getRepository(ReturnRequest).update(id, {
            status: ReturnStatus.Rejected,
            adminNote: dto.adminNote ?? null,
            reviewedById: adminId,
            reviewedAt: new Date(),
          });
          return {
            to: r.user.email,
            orderCode: r.order.code,
            approved: false,
            note: dto.adminNote,
          };
        }

        const moved = (await em.query(
          "with moved as (update orders set status = 'returned', returned_at = now() where id = $1 and status = 'delivered' returning id) select id from moved",
          [orderId],
        )) as unknown[];
        if (!Array.isArray(moved) || moved.length === 0) {
          throw new ConflictException('Đơn không còn ở trạng thái delivered');
        }
        await em.query(
          'insert into order_status_history(order_id, from_status, to_status, actor_type, actor_id, note) values ($1,$2,$3,$4,$5,$6)',
          [orderId, OrderStatus.Delivered, OrderStatus.Returned, ActorType.Admin, adminId, 'Duyệt trả hàng'],
        );

        // Khóa sách theo id tăng dần như lúc đặt hàng, tránh deadlock.
        const items = await em.getRepository(OrderItem).find({ where: { orderId }, order: { bookId: 'ASC' } });
        for (const item of items) {
          const stockRows = (await em.query('with updated as (update books set stock = stock + $1 where id = $2 returning stock) select stock from updated', [
            item.quantity,
            item.bookId,
          ])) as { stock: number }[];
          await em.query(
            `insert into stock_movements(book_id, type, quantity, stock_after, ref_type, ref_id, created_by)
             values ($1,$2,$3,$4,$5,$6,$7)`,
            [
              item.bookId,
              StockMovementType.Return,
              item.quantity,
              stockRows[0].stock,
              StockMovementRefType.Return,
              id,
              adminId,
            ],
          );
        }

        const refundAmount = r.order.subtotal - r.order.discountAmount;
        await em.getRepository(ReturnRequest).update(id, {
          status: ReturnStatus.Approved,
          refundAmount,
          adminNote: dto.adminNote ?? null,
          reviewedById: adminId,
          reviewedAt: new Date(),
        });
        return {
          to: r.user.email,
          orderCode: r.order.code,
          approved: true,
          refundAmount,
          note: dto.adminNote,
        };
      });
    } catch (e) {
      if (e instanceof QueryFailedError) {
        throw validationError('decision', 'Thao tác vi phạm ràng buộc dữ liệu, tải lại và thử lại');
      }
      throw e;
    }

    try {
      await this.mail.send('return-decision', mailJob.to, {
        orderCode: mailJob.orderCode,
        approved: mailJob.approved,
        refundAmount: mailJob.refundAmount,
        note: mailJob.note,
      });
    } catch {
      // Email lỗi không làm hỏng thao tác.
    }
    return this.detail(id);
  }

  private toRow(r: ReturnRequest) {
    return {
      id: r.id,
      status: r.status,
      reason: r.reason,
      refundAmount: r.refundAmount,
      sealConfirmed: r.sealConfirmed,
      createdAt: r.createdAt,
      reviewedAt: r.reviewedAt,
      order: {
        id: r.order.id,
        code: r.order.code,
        totalAmount: r.order.totalAmount,
        subtotal: r.order.subtotal,
        discountAmount: r.order.discountAmount,
      },
      user: { id: r.user.id, fullName: r.user.fullName, email: r.user.email },
    };
  }
}
