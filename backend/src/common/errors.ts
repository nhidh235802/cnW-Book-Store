import {
  ForbiddenException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';

/** Mã lỗi nghiệp vụ trả về ở `error.code` (xem docs/API.md mục 6). */
export const ErrorCode = {
  ValidationError: 'VALIDATION_ERROR',
  InvalidCredentials: 'INVALID_CREDENTIALS',
  InvalidRefreshToken: 'INVALID_REFRESH_TOKEN',
  InvalidOtp: 'INVALID_OTP',
  OtpExpired: 'OTP_EXPIRED',
  OtpAttemptsExceeded: 'OTP_ATTEMPTS_EXCEEDED',
  EmailNotVerified: 'EMAIL_NOT_VERIFIED',
  AccountLocked: 'ACCOUNT_LOCKED',
  AdminOnly: 'ADMIN_ONLY',
  CustomerOnly: 'CUSTOMER_ONLY',
} as const;

/** 422 gắn với một field cụ thể: FE hiển thị lỗi ngay dưới ô nhập. */
export const validationError = (field: string, message: string) =>
  new UnprocessableEntityException({
    code: ErrorCode.ValidationError,
    message: 'Dữ liệu không hợp lệ',
    details: [{ field, message }],
  });

export const unauthorized = (code: string, message: string) =>
  new UnauthorizedException({ code, message });

export const forbidden = (code: string, message: string) =>
  new ForbiddenException({ code, message });
