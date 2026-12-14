import { ParseUUIDPipe } from '@nestjs/common';
import { Matches, ValidationOptions } from 'class-validator';

/**
 * Mọi chuỗi mà cột uuid của Postgres nhận, không xét bit version/variant.
 * Id sinh bằng md5()::uuid trong scripts/seed_*.sql (tác giả, khiếu nại, đổi
 * trả) không đạt kiểm tra RFC của ParseUUIDPipe và IsUUID.
 */
const ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** ParseUUIDPipe với cùng tùy chọn và thông báo lỗi, chỉ nới định dạng. */
export class ParseIdPipe extends ParseUUIDPipe {
  protected isUUID(value: unknown): boolean {
    return typeof value === 'string' && ID_PATTERN.test(value);
  }
}

export const IsId = (options?: ValidationOptions) =>
  Matches(ID_PATTERN, { message: '$property must be a UUID', ...options });
