import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ErrorCode, unauthorized } from '../common/errors';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import Redis from 'ioredis';
import { UserRole } from '../entities';
import { InjectRedis } from '../redis/redis.module';
import { RedisKeys } from '../redis/redis.keys';

export interface TokenPayload {
  sub: string;
  role: UserRole;
  jti: string;
  iat: number;
  exp: number;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  /** Hết hạn refresh token (giây epoch), dùng đặt maxAge cookie. */
  refreshExp: number;
}

const nowSec = () => Math.floor(Date.now() / 1000);

const UNIT_SECONDS: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };

/** "15m" -> 900. Chỉ hỗ trợ s/m/h/d hoặc số giây thuần. */
function ttlToSeconds(ttl: string): number {
  const m = /^(\d+)([smhd])?$/.exec(ttl.trim());
  if (!m) throw new Error(`TTL không hợp lệ: ${ttl}`);
  return Number(m[1]) * (UNIT_SECONDS[m[2] ?? 's']);
}

@Injectable()
export class TokenService {
  private readonly accessSecret: string;
  private readonly refreshSecret: string;
  private readonly accessTtl: string;
  private readonly refreshTtl: string;
  private readonly accessTtlSeconds: number;

  constructor(
    config: ConfigService,
    private readonly jwt: JwtService,
    @InjectRedis() private readonly redis: Redis,
  ) {
    this.accessSecret = config.getOrThrow<string>('JWT_ACCESS_SECRET');
    this.refreshSecret = config.getOrThrow<string>('JWT_REFRESH_SECRET');
    this.accessTtl = config.get<string>('JWT_ACCESS_TTL') ?? '15m';
    this.refreshTtl = config.get<string>('JWT_REFRESH_TTL') ?? '7d';
    this.accessTtlSeconds = ttlToSeconds(this.accessTtl);
  }

  /** Cấp cặp token mới và lưu refresh token (theo jti) vào Redis. */
  async issuePair(user: { id: string; role: UserRole }): Promise<TokenPair> {
    const claims = { sub: user.id, role: user.role };
    const accessToken = await this.jwt.signAsync(claims, {
      secret: this.accessSecret,
      expiresIn: this.accessTtl as never,
      jwtid: randomUUID(),
    });
    const refreshJti = randomUUID();
    const refreshToken = await this.jwt.signAsync(claims, {
      secret: this.refreshSecret,
      expiresIn: this.refreshTtl as never,
      jwtid: refreshJti,
    });
    const { exp } = this.jwt.decode<TokenPayload>(refreshToken);
    await this.redis.set(
      RedisKeys.refreshToken(user.id, refreshJti),
      '1',
      'EX',
      Math.max(exp - nowSec(), 1),
    );
    return { accessToken, refreshToken, refreshExp: exp };
  }

  /** Kiểm tra chữ ký/hạn, danh sách đen (logout) và mốc thu hồi hàng loạt. */
  async verifyAccess(token: string): Promise<TokenPayload> {
    let payload: TokenPayload;
    try {
      payload = await this.jwt.verifyAsync<TokenPayload>(token, {
        secret: this.accessSecret,
      });
    } catch {
      throw new UnauthorizedException('Token không hợp lệ hoặc đã hết hạn');
    }
    const [blacklisted, revokedBefore] = await Promise.all([
      this.redis.exists(RedisKeys.accessBlacklist(payload.jti)),
      this.redis.get(RedisKeys.revokedBefore(payload.sub)),
    ]);
    if (blacklisted || (revokedBefore && payload.iat <= Number(revokedBefore))) {
      throw new UnauthorizedException('Token đã bị thu hồi');
    }
    return payload;
  }

  /** Xoay vòng: refresh token chỉ dùng được một lần. */
  async consumeRefresh(token: string): Promise<TokenPayload> {
    let payload: TokenPayload;
    try {
      payload = await this.jwt.verifyAsync<TokenPayload>(token, {
        secret: this.refreshSecret,
      });
    } catch {
      throw unauthorized(ErrorCode.InvalidRefreshToken, 'Refresh token không hợp lệ hoặc đã hết hạn');
    }
    const removed = await this.redis.del(
      RedisKeys.refreshToken(payload.sub, payload.jti),
    );
    if (!removed) {
      throw unauthorized(ErrorCode.InvalidRefreshToken, 'Refresh token đã bị thu hồi');
    }
    const revokedBefore = await this.redis.get(RedisKeys.revokedBefore(payload.sub));
    if (revokedBefore && payload.iat <= Number(revokedBefore)) {
      throw unauthorized(ErrorCode.InvalidRefreshToken, 'Refresh token đã bị thu hồi');
    }
    return payload;
  }

  /** Đưa access token vào danh sách đen tới khi nó tự hết hạn. */
  async blacklistAccess(jti: string, exp: number) {
    const ttl = exp - nowSec();
    if (ttl > 0) await this.redis.set(RedisKeys.accessBlacklist(jti), '1', 'EX', ttl);
  }

  /** Xóa một refresh token (nếu hợp lệ) khi đăng xuất; bỏ qua nếu token hỏng. */
  async revokeRefresh(token: string | undefined) {
    if (!token) return;
    try {
      const p = await this.jwt.verifyAsync<TokenPayload>(token, {
        secret: this.refreshSecret,
      });
      await this.redis.del(RedisKeys.refreshToken(p.sub, p.jti));
    } catch {
      /* token hỏng/hết hạn: không còn gì để thu hồi */
    }
  }

  /** Thu hồi mọi phiên của user: xóa refresh + vô hiệu mọi access token phát hành trước bây giờ. */
  async revokeAllForUser(userId: string) {
    const keys: string[] = [];
    let cursor = '0';
    do {
      const [next, batch] = await this.redis.scan(
        cursor,
        'MATCH',
        RedisKeys.refreshTokenPattern(userId),
        'COUNT',
        100,
      );
      cursor = next;
      keys.push(...batch);
    } while (cursor !== '0');
    if (keys.length) await this.redis.del(...keys);

    // Mốc chỉ cần sống bằng đúng tuổi thọ của một access token.
    await this.redis.set(
      RedisKeys.revokedBefore(userId),
      String(nowSec()),
      'EX',
      this.accessTtlSeconds,
    );
  }
}
