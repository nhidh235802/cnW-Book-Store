import { UnprocessableEntityException, ValidationPipe, type ValidationError } from '@nestjs/common';

export interface ErrorDetail {
  field: string;
  message: string;
}

function flatten(errors: ValidationError[], parent = ''): ErrorDetail[] {
  return errors.flatMap((e) => {
    const field = parent ? `${parent}.${e.property}` : e.property;
    const own = e.constraints
      ? [{ field, message: Object.values(e.constraints)[0] }]
      : [];
    return [...own, ...flatten(e.children ?? [], field)];
  });
}

/** Sai dữ liệu → 422 `VALIDATION_ERROR` kèm `details[{ field, message }]`. */
export function createValidationPipe() {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) =>
      new UnprocessableEntityException({
        code: 'VALIDATION_ERROR',
        message: 'Dữ liệu không hợp lệ',
        details: flatten(errors),
      }),
  });
}
