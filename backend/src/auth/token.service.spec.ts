import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type Redis from 'ioredis';
import { UserRole } from '../entities';
import { FakeRedis } from './fake-redis';
import { TokenService } from './token.service';

const user = { id: 'user-1', role: UserRole.User };

describe('TokenService', () => {
  let tokens: TokenService;
  let redis: FakeRedis;

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-10-25T00:00:00Z') });
    const values: Record<string, string> = {
      JWT_ACCESS_SECRET: 'access-secret',
      JWT_REFRESH_SECRET: 'refresh-secret',
      JWT_ACCESS_TTL: '15m',
      JWT_REFRESH_TTL: '7d',
    };
    const config = {
      getOrThrow: (k: string) => values[k],
      get: (k: string) => values[k],
    } as unknown as ConfigService;
    redis = new FakeRedis();
    tokens = new TokenService(config, new JwtService(), redis as unknown as Redis);
  });
  afterEach(() => vi.useRealTimers());

  it('verifies a freshly issued access token', async () => {
    const pair = await tokens.issuePair(user);
    const payload = await tokens.verifyAccess(pair.accessToken);
    expect(payload.sub).toBe(user.id);
    expect(payload.role).toBe(UserRole.User);
  });

  it('rejects an access token after it is blacklisted, until it would expire', async () => {
    const pair = await tokens.issuePair(user);
    const { jti, exp } = await tokens.verifyAccess(pair.accessToken);
    await tokens.blacklistAccess(jti, exp);
    await expect(tokens.verifyAccess(pair.accessToken)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(await redis.ttl(`bl:${jti}`)).toBeGreaterThan(0);
  });

  it('rejects expired access tokens', async () => {
    const pair = await tokens.issuePair(user);
    vi.advanceTimersByTime(16 * 60 * 1000);
    await expect(tokens.verifyAccess(pair.accessToken)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('refresh tokens are single-use', async () => {
    const pair = await tokens.issuePair(user);
    await expect(tokens.consumeRefresh(pair.refreshToken)).resolves.toMatchObject({
      sub: user.id,
    });
    await expect(tokens.consumeRefresh(pair.refreshToken)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('revokeAllForUser kills refresh tokens and older access tokens', async () => {
    const pair = await tokens.issuePair(user);
    const other = await tokens.issuePair({ id: 'user-2', role: UserRole.User });
    await tokens.revokeAllForUser(user.id);

    await expect(tokens.verifyAccess(pair.accessToken)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(tokens.consumeRefresh(pair.refreshToken)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    // Người dùng khác không bị ảnh hưởng.
    await expect(tokens.verifyAccess(other.accessToken)).resolves.toBeDefined();

    // Token cấp sau mốc thu hồi dùng được.
    vi.advanceTimersByTime(2000);
    const fresh = await tokens.issuePair(user);
    await expect(tokens.verifyAccess(fresh.accessToken)).resolves.toBeDefined();
  });
});
