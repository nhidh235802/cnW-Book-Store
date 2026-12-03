import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { validationError } from '../../common/errors';
import { toPage } from '../../common/dto/page.dto';
import { parseSort } from '../../common/dto/sort';
import { Complaint, ComplaintStatus } from '../../entities';
import { MailService } from '../../mail/mail.service';
import { StorageService } from '../../storage/storage.service';
import { escapeLike } from '../admin.util';
import { AdminComplaintQueryDto, UpdateComplaintStatusDto } from './admin-complaints.dto';

const COMPLAINT_SORTS = { created: 'c.createdAt' };

/** Luồng hợp lệ: new → in_progress|resolved|rejected; in_progress → resolved|rejected. */
const ALLOWED_FROM: Record<ComplaintStatus, ComplaintStatus[]> = {
  [ComplaintStatus.New]: [ComplaintStatus.InProgress, ComplaintStatus.Resolved, ComplaintStatus.Rejected],
  [ComplaintStatus.InProgress]: [ComplaintStatus.Resolved, ComplaintStatus.Rejected],
  [ComplaintStatus.Resolved]: [],
  [ComplaintStatus.Rejected]: [],
};

/** A06 — Khiếu nại. */
@Injectable()
export class AdminComplaintsService {
  constructor(
    @InjectRepository(Complaint) private readonly complaints: Repository<Complaint>,
    private readonly mail: MailService,
    private readonly storage: StorageService,
  ) {}

  async stats() {
    const rows = (await this.complaints.manager.query(
      'select status, count(*)::int as n from complaints group by status',
    )) as { status: ComplaintStatus; n: number }[];
    const counts: Record<ComplaintStatus, number> = {
      [ComplaintStatus.New]: 0,
      [ComplaintStatus.InProgress]: 0,
      [ComplaintStatus.Resolved]: 0,
      [ComplaintStatus.Rejected]: 0,
    };
    let total = 0;
    for (const r of rows) {
      counts[r.status] = r.n;
      total += r.n;
    }
    return {
      total,
      new: counts.new,
      inProgress: counts.in_progress,
      resolved: counts.resolved,
      rejected: counts.rejected,
    };
  }

  private baseQuery() {
    return this.complaints
      .createQueryBuilder('c')
      .withDeleted()
      .leftJoinAndSelect('c.user', 'u')
      .leftJoinAndSelect('c.order', 'o');
  }

  async list(q: AdminComplaintQueryDto) {
    const qb = this.baseQuery();
    if (q.status) qb.andWhere('c.status = :status', { status: q.status });
    if (q.type) qb.andWhere('c.type = :type', { type: q.type });
    if (q.q?.trim()) {
      const kw = `%${escapeLike(q.q.trim())}%`;
      qb.andWhere(
        new Brackets((w) => {
          w.where('c.code ILIKE :kw', { kw })
            .orWhere('c.subject ILIKE :kw', { kw })
            .orWhere('u.email ILIKE :kw', { kw });
        }),
      );
    }
    const order = parseSort(q.sort, COMPLAINT_SORTS, { column: 'c.createdAt', dir: 'DESC' });
    qb.orderBy(order.column, order.dir).addOrderBy('c.id', 'ASC').skip(q.skip).take(q.limit);
    const [rows, total] = await qb.getManyAndCount();
    return toPage(rows.map((c) => this.toRow(c)), total, q);
  }

  async detail(id: string) {
    const c = await this.baseQuery().where('c.id = :id', { id }).getOne();
    if (!c) throw new NotFoundException('Không tìm thấy khiếu nại');
    // Một ảnh mất không được làm hỏng cả trang (admin vẫn phải trả lời được).
    const evidence = await this.storage.availableEvidenceUrls(c.imageUrls);
    return {
      ...this.toRow(c),
      content: c.content,
      imageUrls: evidence.urls,
      missingImages: evidence.missing,
      resolutionNote: c.resolutionNote,
      resolvedAt: c.resolvedAt,
      order: c.order ? { id: c.order.id, code: c.order.code, status: c.order.status } : null,
    };
  }

  /** UPDATE có điều kiện `status = <cũ>`: hai admin xử lý cùng lúc thì người sau nhận 409. */
  async setStatus(id: string, dto: UpdateComplaintStatusDto) {
    const c = await this.complaints.findOne({ where: { id }, relations: { user: true }, withDeleted: true });
    if (!c) throw new NotFoundException('Không tìm thấy khiếu nại');
    if (!ALLOWED_FROM[c.status].includes(dto.status)) {
      throw validationError('status', `Không thể chuyển từ ${c.status} sang ${dto.status}`);
    }
    const note = dto.resolutionNote?.trim() || null;
    if (dto.status !== ComplaintStatus.InProgress && !note) {
      throw validationError('resolutionNote', 'Bắt buộc nhập phản hồi khi hoàn tất hoặc từ chối');
    }
    const isFinal = dto.status === ComplaintStatus.Resolved || dto.status === ComplaintStatus.Rejected;
    const result = await this.complaints.update(
      { id, status: c.status },
      {
        status: dto.status,
        resolutionNote: note ?? c.resolutionNote,
        resolvedAt: isFinal ? new Date() : c.resolvedAt,
      },
    );
    if (!result.affected) {
      throw new ConflictException('Khiếu nại vừa được người khác xử lý, tải lại và thử lại');
    }
    if (isFinal && note) {
      try {
        await this.mail.send('complaint-reply', c.user.email, {
          complaintCode: c.code,
          subject: c.subject,
          reply: note,
        });
      } catch {
        // Email lỗi không làm hỏng thao tác.
      }
    }
    return { previousStatus: c.status, complaint: await this.detail(id) };
  }

  private toRow(c: Complaint) {
    return {
      id: c.id,
      code: c.code,
      type: c.type,
      subject: c.subject,
      status: c.status,
      user: { id: c.user.id, fullName: c.user.fullName, email: c.user.email },
      orderCode: c.order?.code ?? null,
      createdAt: c.createdAt,
    };
  }
}
