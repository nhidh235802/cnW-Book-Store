import {
  ForbiddenException,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { Public } from '../../common/decorators/public.decorator';
import { OptionalAuth } from '../../common/decorators/optional-auth.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../entities';
import type { TokenService } from '../token.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';

class Sample {
  @Public()
  open() {}

  closed() {}

  @OptionalAuth()
  optional() {}

  @Roles(UserRole.Admin)
  adminOnly() {}
}

function ctx(
  method: keyof Sample,
  request: Record<string, unknown>,
): ExecutionContext {
  return {
    getHandler: () => Sample.prototype[method],
    getClass: () => Sample,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard', () => {
  const payload = {
    sub: 'u1',
    role: UserRole.User,
    jti: 'j1',
    exp: 123,
    iat: 1,
  };
  const tokens = { verifyAccess: vi.fn() } as unknown as TokenService & {
    verifyAccess: ReturnType<typeof vi.fn>;
  };
  const guard = new JwtAuthGuard(new Reflector(), tokens);

  it('accepts a guest on optional auth, but rejects malformed or revoked tokens', async () => {
    await expect(
      guard.canActivate(ctx('optional', { headers: {} })),
    ).resolves.toBe(true);
    for (const authorization of ['', 'Basic abc', 'Bearer']) {
      await expect(
        guard.canActivate(ctx('optional', { headers: { authorization } })),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    }
    tokens.verifyAccess.mockRejectedValue(new UnauthorizedException());
    await expect(
      guard.canActivate(
        ctx('optional', { headers: { authorization: 'Bearer revoked' } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('attaches the authenticated user on optional auth', async () => {
    tokens.verifyAccess.mockResolvedValue(payload);
    const req: Record<string, unknown> = {
      headers: { authorization: 'Bearer good' },
    };
    await guard.canActivate(ctx('optional', req));
    expect(req.user).toMatchObject({ id: payload.sub });
  });

  it('lets @Public() routes through without a token', async () => {
    await expect(guard.canActivate(ctx('open', { headers: {} }))).resolves.toBe(
      true,
    );
  });

  it('rejects missing or non-Bearer Authorization', async () => {
    await expect(
      guard.canActivate(ctx('closed', { headers: {} })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      guard.canActivate(
        ctx('closed', { headers: { authorization: 'Basic abc' } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('attaches { id, role, jti, exp } for a valid token', async () => {
    tokens.verifyAccess.mockResolvedValue(payload);
    const req: Record<string, unknown> = {
      headers: { authorization: 'Bearer good' },
    };
    await expect(guard.canActivate(ctx('closed', req))).resolves.toBe(true);
    expect(req.user).toEqual({
      id: 'u1',
      role: UserRole.User,
      jti: 'j1',
      exp: 123,
    });
  });

  it('propagates rejection from TokenService (revoked/expired)', async () => {
    tokens.verifyAccess.mockRejectedValue(new UnauthorizedException());
    await expect(
      guard.canActivate(
        ctx('closed', { headers: { authorization: 'Bearer bad' } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  it('allows any authenticated user when no @Roles()', () => {
    expect(
      guard.canActivate(ctx('closed', { user: { role: UserRole.User } })),
    ).toBe(true);
  });

  it('allows admin on admin routes', () => {
    expect(
      guard.canActivate(ctx('adminOnly', { user: { role: UserRole.Admin } })),
    ).toBe(true);
  });

  it('forbids a normal user on admin routes', () => {
    expect(() =>
      guard.canActivate(ctx('adminOnly', { user: { role: UserRole.User } })),
    ).toThrow(ForbiddenException);
  });

  it('forbids when there is no user on the request', () => {
    expect(() => guard.canActivate(ctx('adminOnly', {}))).toThrow(
      ForbiddenException,
    );
  });
});
