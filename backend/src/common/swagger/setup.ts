import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';
import { ADMIN_COOKIE, USER_COOKIE } from '../../auth/auth-cookie';
import { ErrorDetailDto, ErrorBodyDto, ErrorResponseDto } from './error.dto';

const COMMON_ERRORS = {
  '429': {
    description:
      '- `TOO_MANY_REQUESTS` — vượt giới hạn chung 100 request/phút/IP (một số API có thêm giới hạn riêng, đã nêu ở phần mô tả)',
    code: 'TOO_MANY_REQUESTS',
    message: 'ThrottlerException: Too Many Requests',
  },
  '500': {
    description: '- `INTERNAL_ERROR` — lỗi hệ thống không lường trước (chi tiết chỉ có trong log server)',
    code: 'INTERNAL_ERROR',
    message: 'Lỗi hệ thống',
  },
};

/** Thêm 429/500 (áp dụng cho mọi API) vào từng operation chưa khai báo. */
function addCommonErrors(document: OpenAPIObject) {
  for (const path of Object.values(document.paths)) {
    for (const op of Object.values(path)) {
      if (!op || typeof op !== 'object' || !('responses' in op)) continue;
      for (const [status, spec] of Object.entries(COMMON_ERRORS)) {
        op.responses[status] ??= {
          description: spec.description,
          content: {
            'application/json': {
              schema: {
                allOf: [{ $ref: '#/components/schemas/ErrorResponseDto' }],
                example: { error: { code: spec.code, message: spec.message } },
              },
            },
          },
        };
      }
    }
  }
}

export function setupSwagger(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('Book Store API')
    .setDescription(
      [
        'Base URL `/api/v1`. Convention, danh sách API và kịch bản test: `docs/API.md`.',
        '',
        '**Thành công:** `{ "data": ... }`, danh sách phân trang có thêm `"meta": { page, limit, total, totalPages }`.',
        '**Lỗi:** `{ "error": { "code", "message", "details?" } }`. Dữ liệu sai → HTTP 422 `VALIDATION_ERROR`.',
        '',
        '**Cách gọi API cần đăng nhập:** `POST /auth/login` (hoặc `/admin/auth/login`) → copy `accessToken` → bấm **Authorize** (góc phải) → dán token (không gõ chữ `Bearer`).',
        'API có biểu tượng ổ khóa là API cần token; không có ổ khóa là API công khai.',
      ].join('\n'),
    )
    .setVersion('1.0')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      description: 'Access token (sống 15 phút) lấy từ API đăng nhập. Chỉ dán token, không kèm chữ `Bearer`.',
    })
    .addCookieAuth(USER_COOKIE.name, { type: 'apiKey', in: 'cookie', name: USER_COOKIE.name }, USER_COOKIE.name)
    .addCookieAuth(ADMIN_COOKIE.name, { type: 'apiKey', in: 'cookie', name: ADMIN_COOKIE.name }, ADMIN_COOKIE.name)
    .build();

  const document = SwaggerModule.createDocument(app, config, {
    extraModels: [ErrorResponseDto, ErrorBodyDto, ErrorDetailDto],
  });
  addCommonErrors(document);

  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: { persistAuthorization: true, displayRequestDuration: true },
  });
}
