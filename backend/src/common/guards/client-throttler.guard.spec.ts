import { Controller, Get, INestApplication, Post } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ClientThrottlerGuard } from './client-throttler.guard';

@Controller()
class PingController {
  @Get('ping')
  read() {
    return 'ok';
  }

  @Post('ping')
  write() {
    return 'ok';
  }
}

const KEY = 'test-internal-key';

describe('ClientThrottlerGuard', () => {
  let app: INestApplication;
  let url: string;

  beforeEach(async () => {
    process.env.INTERNAL_API_KEY = KEY;
    const moduleRef = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 2 }])],
      controllers: [PingController],
      providers: [{ provide: APP_GUARD, useClass: ClientThrottlerGuard }],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.listen(0, '127.0.0.1');
    url = `${await app.getUrl()}/ping`;
  });

  afterEach(async () => {
    delete process.env.INTERNAL_API_KEY;
    await app.close();
  });

  const statuses = async (headers: Record<string, string>, method = 'GET', times = 3) => {
    const result: number[] = [];
    for (let i = 0; i < times; i++) result.push((await fetch(url, { method, headers })).status);
    return result;
  };
  const visitor = (ip: string) => ({ 'x-internal-key': KEY, 'x-client-ip': ip });

  it('đếm riêng từng khách đi qua frontend', async () => {
    expect(await statuses(visitor('203.0.113.1'))).toEqual([200, 200, 429]);
    expect(await statuses(visitor('203.0.113.2'))).toEqual([200, 200, 429]);
  });

  it('bỏ qua IP tự khai khi khoá sai hoặc thiếu', async () => {
    expect(await statuses({ 'x-client-ip': '203.0.113.1' }, 'GET', 2)).toEqual([200, 200]);
    expect(await statuses({ 'x-client-ip': '203.0.113.2', 'x-internal-key': 'sai' }, 'GET', 1)).toEqual([429]);
  });

  it('không đếm việc frontend đọc dữ liệu để dựng trang', async () => {
    expect(await statuses({ 'x-internal-key': KEY }, 'GET', 5)).toEqual([200, 200, 200, 200, 200]);
  });

  it('vẫn đếm request ghi không kèm IP khách', async () => {
    expect(await statuses({ 'x-internal-key': KEY }, 'POST')).toEqual([201, 201, 429]);
  });

  it('chưa đặt INTERNAL_API_KEY thì đếm theo IP kết nối như cũ', async () => {
    delete process.env.INTERNAL_API_KEY;
    expect(await statuses(visitor('203.0.113.1'), 'GET', 2)).toEqual([200, 200]);
    expect(await statuses(visitor('203.0.113.2'), 'GET', 1)).toEqual([429]);
  });
});
