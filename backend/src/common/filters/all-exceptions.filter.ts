import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { QueryFailedError } from 'typeorm';
import type { ErrorDetail } from '../pipes/validation.pipe';

const DEFAULT_CODES: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  410: 'GONE',
  413: 'PAYLOAD_TOO_LARGE',
  422: 'VALIDATION_ERROR',
  429: 'TOO_MANY_REQUESTS',
};

interface ErrorBody {
  message?: string | string[];
  error?: string;
  code?: string;
  details?: ErrorDetail[];
}

// Mã nghiệp vụ tự đặt (EMAIL_NOT_VERIFIED, ADMIN_ONLY…) khác tiêu đề mặc định của Nest ("Forbidden").
const isCustomCode = (v: unknown): v is string =>
  typeof v === 'string' && /^[A-Z][A-Z0-9_]+$/.test(v);

/** SQLSTATE hay gặp từ Postgres, map sang lỗi nghiệp vụ thay vì 500. */
const PG_ERRORS: Record<string, { status: number; code: string; message: string }> = {
  '23505': { status: 409, code: 'CONFLICT', message: 'Giá trị đã tồn tại (trùng slug/mã)' },
  '23503': { status: 409, code: 'CONFLICT', message: 'Bản ghi đang được tham chiếu bởi dữ liệu khác' },
  '22003': { status: 422, code: 'VALIDATION_ERROR', message: 'Giá trị vượt quá giới hạn cho phép' },
};

function pgError(exception: unknown) {
  if (!(exception instanceof QueryFailedError)) return undefined;
  const raw = exception as unknown as { code?: string; driverError?: { code?: string } };
  return PG_ERRORS[raw.driverError?.code ?? raw.code ?? ''];
}

/** Mọi lỗi trả về `{ error: { code, message, details? } }` (xem docs/API.md). */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const raw = exception.getResponse();
      const body: ErrorBody = typeof raw === 'string' ? { message: raw } : (raw as ErrorBody);
      const message = Array.isArray(body.message) ? body.message.join('; ') : body.message;
      return res.status(status).json({
        error: {
          code:
            body.code ??
            (isCustomCode(body.error) ? body.error : undefined) ??
            DEFAULT_CODES[status] ??
            (status >= 500 ? 'INTERNAL_ERROR' : 'ERROR'),
          message: message ?? exception.message,
          ...(body.details ? { details: body.details } : {}),
        },
      });
    }

    const pg = pgError(exception);
    if (pg) {
      this.logger.warn(`${pg.code}: ${exception instanceof Error ? exception.message : ''}`);
      return res.status(pg.status).json({ error: { code: pg.code, message: pg.message } });
    }

    this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      error: { code: 'INTERNAL_ERROR', message: 'Lỗi hệ thống' },
    });
  }
}
