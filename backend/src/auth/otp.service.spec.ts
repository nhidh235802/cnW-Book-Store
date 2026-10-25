import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type Redis from 'ioredis';
import { FakeRedis } from './fake-redis';
import { OtpService } from './otp.service';

const EMAIL = 'a@example.com';

describe('OtpService', () => {
  let otp: OtpService;

  beforeEach(() => {
    vi.useFakeTimers();
    const config = { getOrThrow: () => 'test-secret' } as unknown as ConfigService;
    otp = new OtpService(config, new FakeRedis() as unknown as Redis);
  });
  afterEach(() => vi.useRealTimers());

  const wrongCode = (code: string) => (code === '000000' ? '111111' : '000000');

  it('issues a 6-digit code that verifies once', async () => {
    const code = await otp.issue('verify_email', EMAIL);
    expect(code).toMatch(/^\d{6}$/);
    expect(await otp.verify('verify_email', EMAIL, code)).toBe('ok');
    expect(await otp.verify('verify_email', EMAIL, code)).toBe('expired');
  });

  it('keeps purposes separate', async () => {
    const code = await otp.issue('verify_email', EMAIL);
    expect(await otp.verify('reset_password', EMAIL, code)).toBe('expired');
  });

  it('rejects resend within 60 seconds, allows after', async () => {
    await otp.issue('verify_email', EMAIL);
    await expect(otp.issue('verify_email', EMAIL)).rejects.toBeInstanceOf(HttpException);
    vi.advanceTimersByTime(61_000);
    await expect(otp.issue('verify_email', EMAIL)).resolves.toMatch(/^\d{6}$/);
  });

  it('allows at most 5 sends per hour', async () => {
    for (let i = 0; i < 5; i++) {
      await otp.issue('verify_email', EMAIL);
      vi.advanceTimersByTime(61_000);
    }
    await expect(otp.issue('verify_email', EMAIL)).rejects.toMatchObject({ status: 429 });
  });

  it('destroys the code after 5 wrong attempts', async () => {
    const code = await otp.issue('verify_email', EMAIL);
    const bad = wrongCode(code);
    for (let i = 0; i < 4; i++) {
      expect(await otp.verify('verify_email', EMAIL, bad)).toBe('invalid');
    }
    expect(await otp.verify('verify_email', EMAIL, bad)).toBe('locked');
    expect(await otp.verify('verify_email', EMAIL, code)).toBe('expired');
  });

  it('expires after 10 minutes', async () => {
    const code = await otp.issue('verify_email', EMAIL);
    vi.advanceTimersByTime(10 * 60 * 1000 + 1000);
    expect(await otp.verify('verify_email', EMAIL, code)).toBe('expired');
  });
});
