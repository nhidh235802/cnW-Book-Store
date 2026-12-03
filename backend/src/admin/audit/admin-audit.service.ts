import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { toPage } from '../../common/dto/page.dto';
import { parseSort } from '../../common/dto/sort';
import { AuditLog } from '../../entities';
import { escapeLike, parseOptionalRange } from '../admin.util';
import { AdminAuditLogQueryDto } from './admin-audit.dto';

const AUDIT_SORTS = { created: 'a.createdAt' };

/** A04 — Nhật ký hoạt động admin, chỉ đọc. */
@Injectable()
export class AdminAuditService {
  constructor(@InjectRepository(AuditLog) private readonly logs: Repository<AuditLog>) {}

  async list(q: AdminAuditLogQueryDto) {
    // withDeleted: nhật ký phải giữ tên người làm kể cả khi tài khoản đó đã bị xóa mềm.
    const qb = this.logs.createQueryBuilder('a').withDeleted().leftJoinAndSelect('a.admin', 'u');
    if (q.q?.trim()) {
      qb.andWhere(
        '(public.f_unaccent(u.fullName) ILIKE public.f_unaccent(:kw) OR u.email ILIKE :kw' +
          ' OR a.action ILIKE :kw OR CAST(a.entityId AS text) ILIKE :kw)',
        { kw: `%${escapeLike(q.q.trim())}%` },
      );
    }
    if (q.adminId) qb.andWhere('a.adminId = :adminId', { adminId: q.adminId });
    if (q.action?.trim()) qb.andWhere('a.action ILIKE :action', { action: `${escapeLike(q.action.trim())}%` });
    if (q.entityType?.trim()) qb.andWhere('a.entityType = :entityType', { entityType: q.entityType.trim() });
    const { from, to } = parseOptionalRange(q.from, q.to);
    if (from) qb.andWhere('a.createdAt >= :from', { from });
    if (to) qb.andWhere('a.createdAt < :to', { to });
    const order = parseSort(q.sort, AUDIT_SORTS, { column: 'a.createdAt', dir: 'DESC' });
    qb.orderBy(order.column, order.dir).addOrderBy('a.id', order.dir).skip(q.skip).take(q.limit);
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
