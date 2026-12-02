import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Request } from 'express';
import { Repository } from 'typeorm';
import { AuditLog } from '../entities';

interface AuditEntry {
  adminId: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  req?: Request;
}

/** Nhật ký hoạt động admin (A04): chỉ thêm, không sửa/xóa. */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(@InjectRepository(AuditLog) private readonly repo: Repository<AuditLog>) {}

  /**
   * Ghi nhật ký SAU khi thao tác đã commit. Lỗi ghi log chỉ được ghi vào logger: nếu ném ra thì
   * client nhận 500 dù thay đổi đã lưu, và lần bấm lại sẽ gặp 409/422.
   */
  async log(entry: AuditEntry) {
    try {
      await this.insert(entry);
    } catch (error) {
      this.logger.error(
        `Không ghi được audit ${entry.action} (${entry.entityType} ${entry.entityId ?? '-'}): ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  private async insert(entry: AuditEntry) {
    // jsonb nhận object tuỳ ý; kiểu DeepPartial của TypeORM không nhận Record<string, unknown>.
    await this.repo.insert({
      adminId: entry.adminId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      oldValues: entry.oldValues ?? null,
      newValues: entry.newValues ?? null,
      ip: entry.req?.ip ?? null,
      userAgent: entry.req?.headers['user-agent'] ?? null,
    } as never);
  }
}
