import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  Order,
  OrderStatus,
  Payment,
  PaymentStatus,
  ReturnRequest,
  ReturnStatus,
  UserBankAccount,
} from '../entities';
import { toPage } from '../common/dto/page.dto';
import { SettingsService } from '../settings/settings.service';
import { StorageService } from '../storage/storage.service';
import { MemberAccountService, lockMember } from './member-account.service';
import {
  MemberReturnsQueryDto,
  RefundDto,
  ReturnCreateDto,
} from './member.dto';
import { orderActions } from './member-orders.service';

@Injectable()
export class MemberReturnsService {
  constructor(
    private readonly db: DataSource,
    private readonly settings: SettingsService,
    private readonly storage: StorageService,
    private readonly accounts: MemberAccountService,
  ) {}
  async create(userId: string, dto: ReturnCreateDto) {
    await this.storage.assertOwnedImages(
      'support-evidence',
      userId,
      dto.imageUrls,
    );
    const days = await this.settings.returnWindowDays();
    const id = await this.db.transaction(async (em) => {
      const o = await em.getRepository(Order).findOne({
        where: { id: dto.orderId, userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!o) throw new NotFoundException('Không tìm thấy đơn hàng');
      const existing = await em
        .getRepository(ReturnRequest)
        .findOneBy({ orderId: o.id });
      if (!orderActions(o, existing, days).canRequestReturn)
        throw new ConflictException(
          'Đơn không đủ điều kiện trả hàng hoặc đã có yêu cầu',
        );
      const r = await em
        .getRepository(ReturnRequest)
        .save(
          em
            .getRepository(ReturnRequest)
            .create({ ...dto, userId, status: ReturnStatus.Requested }),
        );
      return r.id;
    });
    return this.detail(userId, id);
  }
  async list(userId: string, q: MemberReturnsQueryDto) {
    const [rows, total] = await this.db
      .getRepository(ReturnRequest)
      .findAndCount({
        where: { userId, ...(q.status ? { status: q.status } : {}) },
        relations: { order: true },
        order: {
          createdAt: q.sort === 'created_asc' ? 'ASC' : 'DESC',
          id: 'ASC',
        },
        skip: q.skip,
        take: q.limit,
      });
    return toPage(
      rows.map((r) => this.row(r)),
      total,
      q,
    );
  }
  private row(r: ReturnRequest) {
    return {
      id: r.id,
      orderId: r.orderId,
      orderCode: r.order.code,
      status: r.status,
      reason: r.reason,
      refundAmount: r.refundAmount,
      adminNote: r.adminNote,
      createdAt: r.createdAt,
      reviewedAt: r.reviewedAt,
      refundTransferredAt: r.refundTransferredAt,
    };
  }
  async detail(userId: string, id: string) {
    const r = await this.db
      .getRepository(ReturnRequest)
      .findOne({ where: { id, userId }, relations: { order: true } });
    if (!r) throw new NotFoundException('Không tìm thấy yêu cầu trả hàng');
    const evidence = await this.storage.availableEvidenceUrls(r.imageUrls);
    return {
      ...this.row(r),
      imageUrls: evidence.urls,
      sealConfirmed: r.sealConfirmed,
      bankName: r.bankName,
      bankAccountNumber: r.bankAccountNumber,
      bankAccountName: r.bankAccountName,
    };
  }
  async refund(userId: string, id: string, dto: RefundDto) {
    await this.db.transaction(async (em) => {
      await lockMember(em, userId);
      const r = await em.getRepository(ReturnRequest).findOne({
        where: { id, userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!r) throw new NotFoundException('Không tìm thấy yêu cầu trả hàng');
      // Retry the same form safely, but never overwrite the completed refund snapshot.
      if (r.status === ReturnStatus.Completed) {
        if (
          r.bankName !== dto.bankName ||
          r.bankAccountNumber !== dto.bankAccountNumber ||
          r.bankAccountName !== dto.bankAccountName
        )
          throw new ConflictException(
            'Yêu cầu đã hoàn tiền với thông tin khác',
          );
        return;
      }
      if (r.status !== ReturnStatus.Approved)
        throw new ConflictException('Yêu cầu chưa được duyệt hoàn tiền');
      const o = await em.getRepository(Order).findOne({
        where: { id: r.orderId, userId },
        lock: { mode: 'pessimistic_write' },
      });
      const p = await em.getRepository(Payment).findOne({
        where: { orderId: r.orderId },
        lock: { mode: 'pessimistic_write' },
      });
      if (
        !o ||
        o.status !== OrderStatus.Returned ||
        !p ||
        p.status !== PaymentStatus.Success ||
        p.amount !== o.totalAmount ||
        r.refundAmount !== o.subtotal - o.discountAmount
      )
        throw new ConflictException(
          'Dữ liệu đơn hoặc thanh toán chưa đủ điều kiện hoàn tiền',
        );
      if (dto.saveAsDefault) {
        const banks = await em
          .getRepository(UserBankAccount)
          .find({ where: { userId } });
        const existing = banks.find(
          (b) =>
            b.bankName.toLowerCase() === dto.bankName.toLowerCase() &&
            b.accountNumber === dto.bankAccountNumber,
        );
        await this.accounts.saveBank(
          em,
          userId,
          {
            bankName: dto.bankName,
            accountNumber: dto.bankAccountNumber,
            accountName: dto.bankAccountName,
            isDefault: true,
          },
          existing?.id,
        );
      }
      await em.getRepository(ReturnRequest).update(r.id, {
        bankName: dto.bankName,
        bankAccountNumber: dto.bankAccountNumber,
        bankAccountName: dto.bankAccountName,
        status: ReturnStatus.Completed,
        refundTransferredAt: new Date(),
        refundTransferNote:
          'Hoàn tiền mô phỏng sau khi khách gửi thông tin ngân hàng',
      });
      await em
        .getRepository(Payment)
        .update(p.id, { status: PaymentStatus.Refunded });
    });
    return this.detail(userId, id);
  }
}
