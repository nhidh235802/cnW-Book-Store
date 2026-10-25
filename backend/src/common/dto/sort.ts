import { UnprocessableEntityException } from '@nestjs/common';

export interface SortOrder {
  column: string;
  dir: 'ASC' | 'DESC';
}

/**
 * Đọc `sort` dạng `<tên>_<asc|desc>` (ví dụ `created_desc`). `allowed` ánh xạ tên công khai → cột/thuộc tính
 * thật, nên client không thể sắp theo cột tuỳ ý. Không truyền `sort` thì dùng `fallback`.
 */
export function parseSort(
  sort: string | undefined,
  allowed: Record<string, string>,
  fallback: SortOrder,
): SortOrder {
  if (!sort) return fallback;
  const m = /^(.+)_(asc|desc)$/.exec(sort);
  const column = m && Object.hasOwn(allowed, m[1]) ? allowed[m[1]] : undefined;
  if (!m || !column) {
    throw new UnprocessableEntityException({
      code: 'VALIDATION_ERROR',
      message: 'Dữ liệu không hợp lệ',
      details: [
        {
          field: 'sort',
          message: `sort phải dạng <tên>_<asc|desc>, tên thuộc: ${Object.keys(allowed).join(', ')}`,
        },
      ],
    });
  }
  return { column, dir: m[2].toUpperCase() as 'ASC' | 'DESC' };
}
