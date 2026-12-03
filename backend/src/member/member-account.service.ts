import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Address, User, UserBankAccount } from '../entities';
import { validationError } from '../common/errors';
import { StorageService } from '../storage/storage.service';
import {
  AddressCreateDto,
  AddressUpdateDto,
  BankCreateDto,
  BankUpdateDto,
  ProfileUpdateDto,
} from './member.dto';

export async function lockMember(em: EntityManager, userId: string) {
  const user = await em
    .getRepository(User)
    .findOne({ where: { id: userId }, lock: { mode: 'pessimistic_write' } });
  if (!user) throw new NotFoundException('Không tìm thấy tài khoản');
  return user;
}

@Injectable()
export class MemberAccountService {
  constructor(
    private readonly db: DataSource,
    private readonly storage: StorageService,
  ) {}

  async updateProfile(userId: string, dto: ProfileUpdateDto) {
    // DTO đã qua pipe mang đủ mọi trường (không gửi = undefined): bỏ chúng đi, nếu không
    // body rỗng vẫn lọt và bản ghi trả về mất các trường không gửi.
    const changes = Object.fromEntries(
      Object.entries(dto).filter(([, value]) => value !== undefined),
    );
    if (!Object.keys(changes).length)
      throw validationError('body', 'Cần ít nhất một trường cập nhật');
    if (dto.birthDate && dto.birthDate > new Date().toISOString().slice(0, 10))
      throw validationError('birthDate', 'Ngày sinh không được ở tương lai');
    if (dto.avatarUrl)
      await this.storage.assertOwnedImages(
        'avatars',
        userId,
        [dto.avatarUrl],
        'avatarUrl',
      );
    return this.db.transaction(async (em) => {
      const u = await lockMember(em, userId);
      Object.assign(u, changes);
      await em.getRepository(User).save(u);
      return {
        id: u.id,
        email: u.email,
        fullName: u.fullName,
        phone: u.phone,
        avatarUrl: u.avatarUrl,
        birthDate: u.birthDate,
        role: u.role,
        status: u.status,
        emailVerifiedAt: u.emailVerifiedAt,
        createdAt: u.createdAt,
      };
    });
  }

  addresses(userId: string) {
    return this.db.getRepository(Address).find({
      where: { userId },
      order: { isDefault: 'DESC', createdAt: 'DESC', id: 'ASC' },
    });
  }
  banks(userId: string) {
    return this.db.getRepository(UserBankAccount).find({
      where: { userId },
      order: { isDefault: 'DESC', createdAt: 'DESC', id: 'ASC' },
    });
  }

  async writeAddress(
    userId: string,
    dto: AddressCreateDto | AddressUpdateDto,
    id?: string,
  ) {
    if (id && !Object.keys(dto).length)
      throw validationError('body', 'Cần ít nhất một trường cập nhật');
    return this.db.transaction(async (em) => {
      await lockMember(em, userId);
      const repo = em.getRepository(Address);
      const rows = await repo.find({ where: { userId } });
      const current = id ? rows.find((r) => r.id === id) : undefined;
      if (id && !current) throw new NotFoundException('Không tìm thấy địa chỉ');
      if (!id && rows.length >= 10)
        throw new ConflictException('Tối đa 10 địa chỉ');
      if (current?.isDefault && dto.isDefault === false)
        throw validationError(
          'isDefault',
          'Hãy chọn địa chỉ khác làm mặc định',
        );
      const isDefault =
        !rows.length || dto.isDefault === true || current?.isDefault === true;
      if (isDefault)
        await repo.update({ userId, isDefault: true }, { isDefault: false });
      return repo.save(repo.create({ ...current, ...dto, userId, isDefault }));
    });
  }
  async deleteAddress(userId: string, id: string) {
    return this.db.transaction(async (em) => {
      await lockMember(em, userId);
      const repo = em.getRepository(Address);
      const row = await repo.findOneBy({ id, userId });
      if (!row) throw new NotFoundException('Không tìm thấy địa chỉ');
      await repo.delete({ id, userId });
      if (row.isDefault) {
        const next = await repo.findOne({
          where: { userId },
          order: { createdAt: 'DESC', id: 'ASC' },
        });
        if (next) await repo.update(next.id, { isDefault: true });
      }
      return { message: 'Đã xóa địa chỉ' };
    });
  }

  async writeBank(
    userId: string,
    dto: BankCreateDto | BankUpdateDto,
    id?: string,
  ) {
    if (id && !Object.keys(dto).length)
      throw validationError('body', 'Cần ít nhất một trường cập nhật');
    return this.db.transaction(async (em) => {
      await lockMember(em, userId);
      return this.saveBank(em, userId, dto, id);
    });
  }
  /** Caller holds the user row lock, including when saving from the refund form. */
  async saveBank(
    em: EntityManager,
    userId: string,
    dto: BankCreateDto | BankUpdateDto,
    id?: string,
  ) {
    const repo = em.getRepository(UserBankAccount);
    const rows = await repo.find({ where: { userId } });
    const current = id ? rows.find((r) => r.id === id) : undefined;
    if (id && !current)
      throw new NotFoundException('Không tìm thấy tài khoản ngân hàng');
    if (current?.isDefault && dto.isDefault === false)
      throw validationError(
        'isDefault',
        'Hãy chọn tài khoản khác làm mặc định',
      );
    const bankName = dto.bankName ?? current?.bankName;
    const accountNumber = dto.accountNumber ?? current?.accountNumber;
    if (
      rows.some(
        (r) =>
          r.id !== id &&
          r.bankName.toLowerCase() === bankName?.toLowerCase() &&
          r.accountNumber === accountNumber,
      )
    )
      throw new ConflictException('Tài khoản ngân hàng đã được lưu');
    const isDefault =
      !rows.length || dto.isDefault === true || current?.isDefault === true;
    if (isDefault)
      await repo.update({ userId, isDefault: true }, { isDefault: false });
    return repo.save(repo.create({ ...current, ...dto, userId, isDefault }));
  }
  async deleteBank(userId: string, id: string) {
    return this.db.transaction(async (em) => {
      await lockMember(em, userId);
      const repo = em.getRepository(UserBankAccount);
      const row = await repo.findOneBy({ id, userId });
      if (!row)
        throw new NotFoundException('Không tìm thấy tài khoản ngân hàng');
      await repo.delete({ id, userId });
      if (row.isDefault) {
        const next = await repo.findOne({
          where: { userId },
          order: { createdAt: 'DESC', id: 'ASC' },
        });
        if (next) await repo.update(next.id, { isDefault: true });
      }
      return { message: 'Đã xóa tài khoản ngân hàng' };
    });
  }
}
