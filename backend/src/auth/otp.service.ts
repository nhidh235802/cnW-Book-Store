import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import Redis from 'ioredis';
import { InjectRedis } from '../redis/redis.module';
import { OtpPurpose, RedisKeys } from '../redis/redis.keys';

export const OTP_TTL_SECONDS = 10 * 60;
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_SECONDS = 60;
const MAX_SENDS_PER_HOUR = 5;

export type OtpVerifyResult = 'ok' | 'invalid' | 'expired' | 'locked';

interface StoredOtp {
  hash: string;
  attempts: number;
}

/** OTP lưu ở Redis dạng băm (HMAC), TTL 10 phút, sai tối đa 5 lần thì hủy mã. */
@Injectable()
export class OtpService {
  private readonly secret: string;

  constructor(
    config: ConfigService,
    @InjectRedis() private readonly redis: Redis,
  ) {
    this.secret = config.getOrThrow<string>('JWT_ACCESS_SECRET');
  }

  private hash(email: string, code: string) {
    return createHmac('sha256', this.secret).update(`${email}:${code}`).digest('hex');
  }

  /** Tạo mã mới (ghi đè mã cũ). Ném 429 nếu gửi lại quá nhanh hoặc quá 5 lần/giờ. */
  async issue(purpose: OtpPurpose, email: string): Promise<string> {
    const cooldown = await this.redis.set(
      RedisKeys.otpCooldown(purpose, email),
      '1',
      'EX',
      RESEND_COOLDOWN_SECONDS,
      'NX',
    );
    if (!cooldown) {
      throw new HttpException(
        `Vui lòng chờ ${RESEND_COOLDOWN_SECONDS} giây trước khi gửi lại mã`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const rateKey = RedisKeys.otpRate(purpose, email);
    const sent = await this.redis.incr(rateKey);
    if (sent === 1) await this.redis.expire(rateKey, 3600);
    if (sent > MAX_SENDS_PER_HOUR) {
      throw new HttpException(
        'Đã gửi mã quá nhiều lần, thử lại sau 1 giờ',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const value: StoredOtp = { hash: this.hash(email, code), attempts: 0 };
    await this.redis.set(
      RedisKeys.otp(purpose, email),
      JSON.stringify(value),
      'EX',
      OTP_TTL_SECONDS,
    );
    return code;
  }

  async verify(purpose: OtpPurpose, email: string, code: string): Promise<OtpVerifyResult> {
    const key = RedisKeys.otp(purpose, email);
    const raw = await this.redis.get(key);
    if (!raw) return 'expired';

    const stored = JSON.parse(raw) as StoredOtp;
    const a = Buffer.from(stored.hash);
    const b = Buffer.from(this.hash(email, code));
    if (a.length === b.length && timingSafeEqual(a, b)) {
      await this.redis.del(key);
      return 'ok';
    }

    stored.attempts += 1;
    if (stored.attempts >= MAX_ATTEMPTS) {
      await this.redis.del(key);
      return 'locked';
    }
    // Giữ nguyên TTL còn lại khi cập nhật số lần sai.
    await this.redis.set(key, JSON.stringify(stored), 'KEEPTTL');
    return 'invalid';
  }
}
