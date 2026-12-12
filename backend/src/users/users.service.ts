import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserRole, UserStatus } from '../entities';

/** Phần tối thiểu để auth chạy được; module users (hồ sơ, địa chỉ…) sẽ mở rộng sau. */
@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly repo: Repository<User>) {}

  findById(id: string) {
    return this.repo.findOne({ where: { id } });
  }

  save(user: User) {
    return this.repo.save(user);
  }

  findByEmail(email: string) {
    return this.repo.findOne({ where: { email } });
  }

  /** passwordHash có `select: false` nên phải lấy riêng khi cần kiểm tra mật khẩu. */
  findByEmailWithPassword(email: string) {
    return this.repo
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.email = :email', { email })
      .getOne();
  }

  findByIdWithPassword(id: string) {
    return this.repo
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.id = :id', { id })
      .getOne();
  }

  async create(data: { email: string; passwordHash: string; fullName: string }) {
    return this.repo.save(this.repo.create(data));
  }

  async createVerified(data: { email: string; passwordHash: string; fullName: string }) {
    return this.repo.save(
      this.repo.create({
        ...data,
        status: UserStatus.Active,
        emailVerifiedAt: new Date(),
      }),
    );
  }

  async updateUnverified(id: string, data: { passwordHash: string; fullName: string }) {
    await this.repo.update(id, data);
  }

  async markVerified(id: string) {
    await this.repo.update(id, {
      status: UserStatus.Active,
      emailVerifiedAt: new Date(),
    });
  }

  async setPassword(id: string, passwordHash: string) {
    await this.repo.update(id, { passwordHash });
  }

  async touchLogin(id: string) {
    await this.repo.update(id, { lastLoginAt: new Date() });
  }

  /** Danh sách cho admin: tìm theo email/họ tên, lọc vai trò/trạng thái, mới nhất trước. */
  async search(q: {
    keyword?: string;
    role?: UserRole;
    status?: UserStatus;
    order: { column: string; dir: 'ASC' | 'DESC' };
    skip: number;
    take: number;
  }): Promise<[User[], number]> {
    const qb = this.repo.createQueryBuilder('u').orderBy(q.order.column, q.order.dir);
    if (q.keyword) {
      qb.andWhere('(u.email ILIKE :kw OR u.fullName ILIKE :kw)', {
        // Escape ký tự đặc biệt của LIKE để từ khóa như "50%" tìm đúng nghĩa đen.
        kw: `%${q.keyword.replace(/[\\%_]/g, '\\$&')}%`,
      });
    }
    if (q.role) qb.andWhere('u.role = :role', { role: q.role });
    if (q.status) qb.andWhere('u.status = :status', { status: q.status });
    return qb.skip(q.skip).take(q.take).getManyAndCount();
  }

  /** Chỉ ghi hai cột này: `save()` cả bản ghi đã đọc trước đó có thể hoàn tác một lệnh khóa vừa xảy ra. */
  async setContact(id: string, data: { fullName: string; phone: string | null }) {
    await this.repo.update(id, data);
  }

  async setStatus(id: string, status: UserStatus) {
    await this.repo.update(id, { status });
  }

  async setRole(id: string, role: UserRole) {
    await this.repo.update(id, { role });
  }
}
