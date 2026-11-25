import { Injectable } from '@nestjs/common';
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
  constructor(@InjectRepository(AuditLog) private readonly repo: Repository<AuditLog>) {}

  async log(entry: AuditEntry) {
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
