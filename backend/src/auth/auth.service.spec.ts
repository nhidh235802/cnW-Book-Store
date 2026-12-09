import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpException } from '@nestjs/common';
import * as argon2 from 'argon2';
import type Redis from 'ioredis';
import { User, UserRole, UserStatus } from '../entities';
import type { MailService } from '../mail/mail.service';
import type { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { FakeRedis } from './fake-redis';
import type { OtpService } from './otp.service';
import type { TokenService } from './token.service';

const PASSWORD = 'Matkhau123';

/** Status and business code of the HttpException a call is refused with. */
async function refusal(call: Promise<unknown>) {
  const error = await call.then(
    () => undefined,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(HttpException);
  const http = error as HttpException;
  return { status: http.getStatus(), code: (http.getResponse() as { code?: string }).code };
}

describe('AuthService: each sign-in gate takes only its own role', () => {
  let user: User;
  let auth: AuthService;
  const tokens = {
    issuePair: vi.fn(),
    consumeRefresh: vi.fn(),
  };

  beforeEach(async () => {
    user = {
      id: 'user-1',
      email: 'someone@example.com',
      passwordHash: await argon2.hash(PASSWORD),
      role: UserRole.User,
      status: UserStatus.Active,
    } as User;
    const users = {
      findByEmailWithPassword: () => Promise.resolve(user),
      findById: () => Promise.resolve(user),
      touchLogin: () => Promise.resolve(),
    };
    tokens.issuePair.mockReset().mockResolvedValue({ accessToken: 'a', refreshToken: 'r' });
    tokens.consumeRefresh.mockReset().mockResolvedValue({ sub: user.id });
    auth = new AuthService(
      users as unknown as UsersService,
      tokens as unknown as TokenService,
      {} as OtpService,
      {} as MailService,
      new FakeRedis() as unknown as Redis,
    );
  });

  const login = (scope: 'user' | 'admin', password = PASSWORD) =>
    auth.login({ email: user.email, password }, scope);

  it('signs a customer in on the customer gate', async () => {
    await login('user');
    expect(tokens.issuePair).toHaveBeenCalledOnce();
  });

  it('refuses an admin on the customer gate and issues no session', async () => {
    user.role = UserRole.Admin;
    expect(await refusal(login('user'))).toEqual({ status: 403, code: 'CUSTOMER_ONLY' });
    expect(tokens.issuePair).not.toHaveBeenCalled();
  });

  it('does not reveal that an account is an admin until the password is right', async () => {
    user.role = UserRole.Admin;
    expect(await refusal(login('user', 'Saimatkhau1'))).toEqual({
      status: 401,
      code: 'INVALID_CREDENTIALS',
    });
  });

  it('still signs an admin in on the admin gate, and still refuses a customer there', async () => {
    expect(await refusal(login('admin'))).toEqual({ status: 403, code: 'ADMIN_ONLY' });
    user.role = UserRole.Admin;
    await login('admin');
    expect(tokens.issuePair).toHaveBeenCalledOnce();
  });

  it('ends a customer session that belongs to an admin when it is refreshed', async () => {
    user.role = UserRole.Admin;
    expect(await refusal(auth.refresh('r', 'user'))).toEqual({
      status: 401,
      code: 'INVALID_REFRESH_TOKEN',
    });
    expect(tokens.issuePair).not.toHaveBeenCalled();
  });

  it('keeps refreshing each role on its own gate', async () => {
    await auth.refresh('r', 'user');
    user.role = UserRole.Admin;
    await auth.refresh('r', 'admin');
    expect(tokens.issuePair).toHaveBeenCalledTimes(2);
  });
});

describe('AuthService: registration creates DB user only after OTP verification', () => {
  it('stores pending registration in Redis, rejects login before verify, and creates verified user on verifyEmail', async () => {
    const redis = new FakeRedis();
    const dbUsers = new Map<string, User>();
    const users = {
      findByEmail: vi.fn(async (email: string) => dbUsers.get(email) ?? null),
      findByEmailWithPassword: vi.fn(async (email: string) => dbUsers.get(email) ?? null),
      create: vi.fn(),
      createVerified: vi.fn(async (data: { email: string; passwordHash: string; fullName: string }) => {
        const created = {
          id: 'new-user-1',
          email: data.email,
          passwordHash: data.passwordHash,
          fullName: data.fullName,
          role: UserRole.User,
          status: UserStatus.Active,
          emailVerifiedAt: new Date(),
        } as User;
        dbUsers.set(data.email, created);
        return created;
      }),
    };
    const tokens = {
      issuePair: vi.fn(async () => ({ accessToken: 'a', refreshToken: 'r', refreshExp: 9999999999 })),
    };
    const otp = {
      issue: vi.fn(async () => '123456'),
      verify: vi.fn(async (_purpose: string, _email: string, code: string) =>
        code === '123456' ? 'ok' : 'invalid',
      ),
    };
    const mail = { send: vi.fn(async () => ({ jobId: '1' })) };

    const auth = new AuthService(
      users as unknown as UsersService,
      tokens as unknown as TokenService,
      otp as unknown as OtpService,
      mail as unknown as MailService,
      redis as unknown as Redis,
    );

    await auth.register({
      fullName: 'Nguyen Van A',
      email: 'new@example.com',
      password: PASSWORD,
      confirmPassword: PASSWORD,
    });

    expect(users.create).not.toHaveBeenCalled();
    expect(users.createVerified).not.toHaveBeenCalled();
    expect(mail.send).toHaveBeenCalledOnce();
    expect(await refusal(auth.login({ email: 'new@example.com', password: PASSWORD }, 'user'))).toEqual({
      status: 401,
      code: 'INVALID_CREDENTIALS',
    });

    const verified = await auth.verifyEmail({ email: 'new@example.com', otp: '123456' });
    expect(users.createVerified).toHaveBeenCalledOnce();
    expect(verified.accessToken).toBe('a');
    expect(dbUsers.get('new@example.com')?.status).toBe(UserStatus.Active);
    expect(await redis.get('auth:pending:new@example.com')).toBeNull();
  });
});
