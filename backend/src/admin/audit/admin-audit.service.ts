import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { toPage } from '../../common/dto/page.dto';
import { parseSort } from '../../common/dto/sort';
import { AuditLog } from '../../entities';
import { escapeLike, parseDateRange } from '../admin.util';
import { AdminAuditLogQueryDto } from './admin-audit.dto';

const AUDIT_SORTS = { created: 'a.createdAt' };

/** A04 — Nhật ký hoạt động admin, chỉ đọc. */
@Injectable()
export class AdminAuditService {
  constructor(@InjectRepository(AuditLog) private readonly logs: Repository<AuditLog>) {}

  async list(q: AdminAuditLogQueryDto) {
    const qb = this.logs.createQueryBuilder('a').leftJoinAndSelect('a.admin', 'u');
    if (q.adminId) qb.andWhere('a.adminId = :adminId', { adminId: q.adminId });
    if (q.action?.trim()) qb.andWhere('a.action ILIKE :action', { action: `${escapeLike(q.action.trim())}%` });
    if (q.entityType?.trim()) qb.andWhere('a.entityType = :entityType', { entityType: q.entityType.trim() });
    if (q.from || q.to) {
      const { from, to } = parseDateRange(q.from, q.to, 30);
      qb.andWhere('a.createdAt >= :from AND a.createdAt < :to', { from, to });
    }
    const order = parseSort(q.sort, AUDIT_SORTS, { column: 'a.createdAt', dir: 'DESC' });
    qb.orderBy(order.column, order.dir).addOrderBy('a.id', 'DESC').skip(q.skip).take(q.limit);
    const [rows, total] = await qb.getManyAndCount();
    return toPage(
      rows.map((a) => ({
        id: a.id,
        adminId: a.adminId,
        adminName: a.admin?.fullName ?? null,
        adminEmail: a.admin?.email ?? null,
        action: a.action,
        entityType: a.entityType,
        entityId: a.entityId,
        oldValues: a.oldValues,
        newValues: a.newValues,
        ip: a.ip,
        userAgent: a.userAgent,
        createdAt: a.createdAt,
      })),
      total,
      q,
    );
  }
}
