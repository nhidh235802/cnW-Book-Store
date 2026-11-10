import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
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

    this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      error: { code: 'INTERNAL_ERROR', message: 'Lỗi hệ thống' },
    });
  }
}
