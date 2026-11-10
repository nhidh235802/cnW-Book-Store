import 'reflect-metadata';
import { type INestApplication, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { TokenService } from '../auth/token.service';
import { createValidationPipe } from '../common/pipes/validation.pipe';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter';
import { CartController } from './cart.controller';
import { CartService } from './cart.service';
describe('Cart HTTP', () => {
  let app: INestApplication;
  const cart = {
    access: vi.fn(async () => ({ items: [], selectedSubtotal: 0 })),
    merge: vi.fn(async () => ({
      items: [],
      selectedSubtotal: 0,
      adjustments: [],
    })),
    promo: vi.fn(async () => ({
      code: 'A',
      discountAmount: 100,
      newTotal: 900,
    })),
  };
  const id = 'ae06664f-53ec-436f-bb31-53f9490bc5e1';
  beforeAll(async () => {
    const m = await Test.createTestingModule({
      controllers: [CartController],
      providers: [{ provide: CartService, useValue: cart }],
    }).compile();
    app = m.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(createValidationPipe());
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalGuards(
      new JwtAuthGuard(new Reflector(), {
        verifyAccess: async (token: string) => {
          if (token !== 'good') throw new UnauthorizedException();
          return { sub: id };
        },
      } as TokenService),
    );
    await app.init();
  });
  afterAll(async () => {
    await app.close();
  });
  it('documents all seven operations', () => {
    const { paths } = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().addBearerAuth().build(),
    );
    expect(
      Object.entries(paths)
        .flatMap(([p, methods]) => Object.keys(methods).map((m) => m + ' ' + p))
        .sort(),
    ).toEqual(
      [
        'get /api/v1/cart',
        'delete /api/v1/cart',
        'post /api/v1/cart/items',
        'patch /api/v1/cart/items/{itemId}',
        'delete /api/v1/cart/items/{itemId}',
        'post /api/v1/cart/promo',
        'post /api/v1/cart/merge',
      ].sort(),
    );
  });
  it('serves guest CRUD and forwards the token/absolute quantity', async () => {
    const api = request(app.getHttpServer()),
      url = '/api/v1/cart';
    expect((await api.get(url)).body.data.items).toEqual([]);
    await api
      .post(url + '/items')
      .send({ bookId: id, quantity: 2 })
      .expect(201);
    await api
      .patch(url + '/items/' + id)
      .set('X-Cart-Token', 'example')
      .send({ quantity: 1, selected: false })
      .expect(200);
    expect(cart.access).toHaveBeenCalledWith(undefined, 'example', {
      kind: 'update',
      id,
      dto: { quantity: 1, selected: false },
    });
    await api.delete(url + '/items/' + id).expect(200);
    await api.delete(url).expect(200);
  });
  it('requires JWT for merge and promo even with a cart token', async () => {
    const api = request(app.getHttpServer());
    for (const path of ['merge', 'promo'])
      await api
        .post('/api/v1/cart/' + path)
        .set('X-Cart-Token', 'guest')
        .expect(401);
    await api
      .get('/api/v1/cart')
      .set('Authorization', 'Bearer expired')
      .expect(401);
    await api
      .post('/api/v1/cart/merge')
      .set('Authorization', 'Bearer good')
      .set('Idempotency-Key', id)
      .send({ items: [{ bookId: id, quantity: 1 }] })
      .expect(200);
    await api
      .post('/api/v1/cart/promo')
      .set('Authorization', 'Bearer good')
      .send({ code: 'A', paymentMethod: 'cod' })
      .expect(200);
  });
  it('rejects invalid quantities, unknown fields, nullable booleans and tampered totals', async () => {
    const api = request(app.getHttpServer());
    for (const body of [
      { quantity: 0 },
      { quantity: 1.5 },
      { quantity: 1, selected: null },
      { quantity: 1, price: 1 },
    ])
      await api
        .post('/api/v1/cart/items')
        .send({ bookId: id, ...body })
        .expect(422);
    const invalid = await api
      .patch('/api/v1/cart/items/not-uuid')
      .send({ selected: false })
      .expect(422);
    expect(invalid.body.error.details[0].field).toBe('itemId');
    await api
      .post('/api/v1/cart/promo')
      .set('Authorization', 'Bearer good')
      .send({ code: 'A', paymentMethod: 'cod', newTotal: 0 })
      .expect(422);
  });
});
