import {
  ArgumentsHost,
  ForbiddenException,
  HttpException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { IsEmail, Length } from 'class-validator';
import { lastValueFrom, of } from 'rxjs';
import { QueryFailedError } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { Paginated, toPage } from './dto/page.dto';
import { parseSort } from './dto/sort';
import { AllExceptionsFilter } from './filters/all-exceptions.filter';
import { ResponseInterceptor } from './interceptors/response.interceptor';
import { createValidationPipe } from './pipes/validation.pipe';

function run(exception: unknown) {
  const json = vi.fn();
  const status = vi.fn((_code: number) => ({ json }));
  const host = {
    switchToHttp: () => ({ getResponse: () => ({ status }) }),
  } as unknown as ArgumentsHost;
  new AllExceptionsFilter().catch(exception, host);
  return { status: status.mock.calls[0][0] as number, body: json.mock.calls[0][0] };
}

describe('AllExceptionsFilter', () => {
  it('maps HttpException to { error: { code, message } } with a default code', () => {
    const { status, body } = run(new UnauthorizedException('Thiếu access token'));
    expect(status).toBe(401);
    expect(body).toEqual({ error: { code: 'UNAUTHORIZED', message: 'Thiếu access token' } });
  });

  it('uses custom business codes (EMAIL_NOT_VERIFIED, ADMIN_ONLY…)', () => {
    const { body } = run(new ForbiddenException({ message: 'Chưa xác thực', error: 'ADMIN_ONLY' }));
    expect(body.error.code).toBe('ADMIN_ONLY');
  });

  it('does not treat Nest default titles as codes', () => {
    const { body } = run(new ForbiddenException('Không đủ quyền'));
    expect(body.error.code).toBe('FORBIDDEN');
  });

  it('keeps details for validation errors', () => {
    const details = [{ field: 'email', message: 'Invalid email' }];
    const { status, body } = run(
      new UnprocessableEntityException({ code: 'VALIDATION_ERROR', message: 'x', details }),
    );
    expect(status).toBe(422);
    expect(body.error).toMatchObject({ code: 'VALIDATION_ERROR', details });
  });

  it('maps Postgres constraint errors instead of returning 500', () => {
    const pg = (code: string) => new QueryFailedError('insert', [], Object.assign(new Error('pg'), { code }));
    const dup = run(pg('23505'));
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('CONFLICT');
    expect(run(pg('23503')).status).toBe(409);
    const overflow = run(pg('22003'));
    expect(overflow.status).toBe(422);
    expect(overflow.body.error.code).toBe('VALIDATION_ERROR');
    // Lỗi DB không nằm trong bảng map vẫn là 500.
    expect(run(pg('42P01')).status).toBe(500);
  });

  it('maps 429 and unknown 5xx', () => {
    expect(run(new HttpException('slow down', 429)).body.error.code).toBe('TOO_MANY_REQUESTS');
    const unknown = run(new Error('boom'));
    expect(unknown.status).toBe(500);
    expect(unknown.body).toEqual({ error: { code: 'INTERNAL_ERROR', message: 'Lỗi hệ thống' } });
  });
});

describe('ResponseInterceptor', () => {
  const intercept = (value: unknown) =>
    lastValueFrom(new ResponseInterceptor().intercept({} as never, { handle: () => of(value) }));

  it('wraps plain results in { data }', async () => {
    expect(await intercept({ id: 1 })).toEqual({ data: { id: 1 } });
    expect(await intercept(undefined)).toEqual({ data: null });
  });

  it('splits Paginated into { data, meta }', async () => {
    const page = toPage(['a', 'b'], 45, { page: 2, limit: 20 });
    expect(page).toBeInstanceOf(Paginated);
    expect(await intercept(page)).toEqual({
      data: ['a', 'b'],
      meta: { page: 2, limit: 20, total: 45, totalPages: 3 },
    });
  });
});

describe('parseSort', () => {
  const allowed = { created: 'u.createdAt', last_login: 'u.lastLoginAt' };
  const fallback = { column: 'u.createdAt', dir: 'DESC' as const };

  it('parses <name>_<asc|desc> including names with underscores', () => {
    expect(parseSort('last_login_asc', allowed, fallback)).toEqual({
      column: 'u.lastLoginAt',
      dir: 'ASC',
    });
  });

  it('falls back when absent and rejects unknown fields/directions', () => {
    expect(parseSort(undefined, allowed, fallback)).toBe(fallback);
    expect(() => parseSort('password_asc', allowed, fallback)).toThrow(UnprocessableEntityException);
    expect(() => parseSort('created_up', allowed, fallback)).toThrow(UnprocessableEntityException);
    expect(() => parseSort('constructor_asc', allowed, fallback)).toThrow(UnprocessableEntityException);
  });
});

describe('validation pipe', () => {
  class Dto {
    @IsEmail({}, { message: 'Invalid email' })
    email: string;

    @Length(3, 5)
    code: string;
  }
  const pipe = createValidationPipe();
  const meta = { type: 'body' as const, metatype: Dto };

  it('returns 422 VALIDATION_ERROR with details[{ field, message }]', async () => {
    const err = await pipe.transform({ email: 'x', code: 'abcdefgh' }, meta).catch((e) => e);
    expect(err).toBeInstanceOf(UnprocessableEntityException);
    const body = err.getResponse();
    expect(body.code).toBe('VALIDATION_ERROR');
    expect(body.details).toEqual(
      expect.arrayContaining([{ field: 'email', message: 'Invalid email' }]),
    );
    expect(body.details.map((d: { field: string }) => d.field)).toContain('code');
  });

  it('rejects unknown properties', async () => {
    const err = await pipe.transform({ email: 'a@b.com', code: 'abc', extra: 1 }, meta).catch((e) => e);
    expect(err.getResponse().details[0].field).toBe('extra');
  });
});
