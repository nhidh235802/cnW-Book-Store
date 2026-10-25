import { applyDecorators, type Type } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiExtraModels,
  ApiResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { ErrorResponseDto } from './error.dto';

interface SuccessOptions {
  /** Mặc định 200. */
  status?: number;
  description: string;
  /** Header phản hồi, ví dụ Set-Cookie. */
  headers?: Record<string, { description: string; schema?: { type: string } }>;
}

/** Thành công: `{ data: <Model> }` (hoặc `{ data: [<Model>] }` khi `isArray`). Model = null → `{ data: null }`. */
export function ApiData(model: Type<unknown> | null, opts: SuccessOptions & { isArray?: boolean }) {
  const item = model ? { $ref: getSchemaPath(model) } : { nullable: true, example: null };
  return applyDecorators(
    ...(model ? [ApiExtraModels(model)] : []),
    ApiResponse({
      status: opts.status ?? 200,
      description: opts.description,
      headers: opts.headers,
      schema: {
        type: 'object',
        required: ['data'],
        properties: { data: opts.isArray ? { type: 'array', items: item } : item },
      },
    }),
  );
}

/** Thành công có phân trang: `{ data: [<Model>], meta: { page, limit, total, totalPages } }`. */
export function ApiPaged(model: Type<unknown>, description: string) {
  return applyDecorators(
    ApiExtraModels(model),
    ApiResponse({
      status: 200,
      description,
      schema: {
        type: 'object',
        required: ['data', 'meta'],
        properties: {
          data: { type: 'array', items: { $ref: getSchemaPath(model) } },
          meta: {
            type: 'object',
            required: ['page', 'limit', 'total', 'totalPages'],
            properties: {
              page: { type: 'integer', example: 1 },
              limit: { type: 'integer', example: 20 },
              total: { type: 'integer', example: 42 },
              totalPages: { type: 'integer', example: 3 },
            },
          },
        },
      },
    }),
  );
}

export interface ErrorSpec {
  status: number;
  /** Các `error.code` có thể gặp ở mã này, kèm giải thích ngắn. */
  codes: Record<string, string>;
}

/** Lỗi `status` với danh sách `error.code` có thể gặp; mô tả liệt kê từng mã. */
export function ApiError(spec: ErrorSpec) {
  const entries = Object.entries(spec.codes);
  const description = entries.map(([code, text]) => `- \`${code}\` — ${text}`).join('\n');
  const [firstCode, firstText] = entries[0];
  return ApiResponse({
    status: spec.status,
    description,
    schema: {
      allOf: [{ $ref: getSchemaPath(ErrorResponseDto) }],
      example: {
        error: {
          code: firstCode,
          message: firstText,
          ...(firstCode === 'VALIDATION_ERROR'
            ? { details: [{ field: 'email', message: 'email must be an email' }] }
            : {}),
        },
      },
    },
  });
}

export const E = {
  /** 422 dữ liệu sai; `extra` thêm các mã riêng của endpoint (OTP sai…). */
  validation: (extra: Record<string, string> = {}): ErrorSpec => ({
    status: 422,
    codes: { VALIDATION_ERROR: 'Dữ liệu sai; `details[]` nêu từng `field`', ...extra },
  }),
  unauthorized: (extra: Record<string, string> = {}): ErrorSpec => ({
    status: 401,
    codes: {
      UNAUTHORIZED: 'Thiếu, sai, hết hạn hoặc đã bị thu hồi access token (đăng xuất, đổi mật khẩu, bị khóa, đổi vai trò)',
      ...extra,
    },
  }),
  /** `generic = false` khi endpoint công khai (đăng nhập) — không có lỗi thiếu quyền chung. */
  forbidden: (extra: Record<string, string> = {}, generic = true): ErrorSpec => ({
    status: 403,
    codes: { ...(generic ? { FORBIDDEN: 'Không đủ quyền (cần vai trò admin)' } : {}), ...extra },
  }),
  notFound: (what: string): ErrorSpec => ({
    status: 404,
    codes: { NOT_FOUND: `Không tìm thấy ${what}` },
  }),
  conflict: (text: string): ErrorSpec => ({ status: 409, codes: { CONFLICT: text } }),
  tooMany: (text: string): ErrorSpec => ({ status: 429, codes: { TOO_MANY_REQUESTS: text } }),
  tooLarge: (): ErrorSpec => ({
    status: 413,
    codes: { PAYLOAD_TOO_LARGE: 'File vượt quá 10MB (giới hạn tầng upload)' },
  }),
};

/** Nhiều mã lỗi trong một decorator. Các mã 429/500 chung được thêm tự động ở main.ts. */
export const ApiErrors = (...specs: ErrorSpec[]) =>
  applyDecorators(ApiExtraModels(ErrorResponseDto), ...specs.map(ApiError));

/** Endpoint cần Bearer access token: hiện ổ khóa + nút Authorize trong Swagger. */
export const ApiAuth = () => applyDecorators(ApiBearerAuth());
