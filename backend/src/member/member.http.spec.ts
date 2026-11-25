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
import {
  MemberAccountController,
  MemberContentController,
  MemberOrdersController,
  MemberReturnsController,
  MemberReviewsController,
} from './member.controller';
import { MemberAccountService } from './member-account.service';
import { MemberContentService } from './member-content.service';
import { MemberOrdersService, orderActions } from './member-orders.service';
import { MemberReturnsService } from './member-returns.service';
import { UploadsController } from '../storage/uploads.controller';
import { StorageService } from '../storage/storage.service';
import { OrderStatus, ReturnStatus } from '../entities';

describe('Member HTTP contract', () => {
  let app: INestApplication;
  const id = 'ae06664f-53ec-436f-bb31-53f9490bc5e1';
  const accounts = {
    updateProfile: vi.fn(async () => ({ fullName: 'An' })),
    writeAddress: vi.fn(async () => ({ id })),
    addresses: vi.fn(async () => []),
  };
  const content = {
    createReview: vi.fn(async () => ({ id, status: 'pending' })),
  };
  beforeAll(async () => {
    const m = await Test.createTestingModule({
      controllers: [
        MemberAccountController,
        MemberContentController,
        MemberOrdersController,
        MemberReturnsController,
        MemberReviewsController,
        UploadsController,
      ],
      providers: [
        { provide: MemberAccountService, useValue: accounts },
        { provide: MemberContentService, useValue: content },
        { provide: MemberOrdersService, useValue: {} },
        { provide: MemberReturnsService, useValue: {} },
        { provide: StorageService, useValue: {} },
      ],
    }).compile();
    app = m.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(createValidationPipe());
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new AllExceptionsFilter());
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
  it('documents 30 new operations plus the existing avatar upload; all require bearer auth', async () => {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().addBearerAuth().build(),
    );
    const ops = Object.entries(doc.paths).flatMap(([path, methods]) =>
      Object.entries(methods).map(([method, operation]) => ({
        path,
        method,
        operation,
      })),
    );
    expect(ops).toHaveLength(31);
    for (const { path, method, operation } of ops) {
      expect(operation.security).toEqual([{ bearer: [] }]);
      const success =
        operation.responses?.['200'] ?? operation.responses?.['201'];
      expect(success).toBeDefined();
      await request(app.getHttpServer())
        [method as 'get'](path.replace(/\{[^}]+\}/g, id))
        .expect(401);
    }
  });
  it('passes only allowed profile fields and authenticated owner', async () => {
    const res = await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Authorization', 'Bearer good')
      .send({ fullName: ' An ', phone: null })
      .expect(200);
    expect(res.body.data.fullName).toBe('An');
    expect(accounts.updateProfile).toHaveBeenCalledWith(
      id,
      expect.objectContaining({ fullName: 'An', phone: null }),
    );
    for (const body of [
      { role: 'admin' },
      { userId: id },
      { fullName: null },
      { birthDate: '2025-02-30' },
    ])
      await request(app.getHttpServer())
        .patch('/api/v1/users/me')
        .set('Authorization', 'Bearer good')
        .send(body)
        .expect(422);
  });
  it('rejects invalid IDs, null flags, excessive images and unsealed returns', async () => {
    const api = request(app.getHttpServer());
    await api
      .patch('/api/v1/users/me/addresses/bad')
      .set('Authorization', 'Bearer good')
      .send({ label: 'Home' })
      .expect(422);
    await api
      .patch(`/api/v1/users/me/addresses/${id}`)
      .set('Authorization', 'Bearer good')
      .send({ isDefault: null })
      .expect(422);
    for (const body of [
      { orderId: id, reason: 'Lỗi', imageUrls: ['a'], sealConfirmed: false },
      { orderId: id, reason: 'Lỗi', imageUrls: [], sealConfirmed: true },
    ])
      await api
        .post('/api/v1/users/me/return-requests')
        .set('Authorization', 'Bearer good')
        .send(body)
        .expect(422);
    await api
      .post(`/api/v1/books/${id}/reviews`)
      .set('Authorization', 'Bearer good')
      .send({
        rating: 5,
        imageUrls: Array.from({ length: 6 }, (_, i) => String(i)),
      })
      .expect(422);
    await api
      .post(`/api/v1/users/me/return-requests/${id}/refund`)
      .set('Authorization', 'Bearer good')
      .send({
        bankName: 'Bank',
        bankAccountNumber: '123',
        bankAccountName: 'An',
        refundAmount: 999,
      })
      .expect(422);
  });
  it('accepts review without orderId, rejects client supplied verified-purchase flags', async () => {
    const api = request(app.getHttpServer());
    await api
      .post(`/api/v1/books/${id}/reviews`)
      .set('Authorization', 'Bearer good')
      .send({ rating: 5 })
      .expect(201);
    expect(content.createReview).toHaveBeenCalledWith(
      id,
      id,
      expect.objectContaining({ rating: 5 }),
    );
    await api
      .post(`/api/v1/books/${id}/reviews`)
      .set('Authorization', 'Bearer good')
      .send({ rating: 5, isVerifiedPurchase: true })
      .expect(422);
    await api
      .get('/api/v1/users/me/orders?status=nonsense')
      .set('Authorization', 'Bearer good')
      .expect(422);
    await api
      .get('/api/v1/users/me/addresses')
      .set('Authorization', 'Bearer good')
      .expect(200);
  });
});

it('enforces exact return deadline, guest exclusion and open-return completion rules', () => {
  const o = {
    userId: 'member',
    status: OrderStatus.Delivered,
    deliveredAt: new Date('2026-11-01T00:00:00Z'),
  };
  const end = new Date('2026-11-08T00:00:00Z').getTime();
  expect(orderActions(o, null, 7, end - 1).canRequestReturn).toBe(true);
  expect(orderActions(o, null, 7, end).canRequestReturn).toBe(false);
  expect(
    orderActions({ ...o, userId: null }, null, 7, end - 1).canRequestReturn,
  ).toBe(false);
  expect(
    orderActions(o, { status: ReturnStatus.Requested }, 7, end - 1).canComplete,
  ).toBe(false);
  expect(
    orderActions(o, { status: ReturnStatus.Rejected }, 7, end - 1),
  ).toMatchObject({ canComplete: true, canRequestReturn: false });
});
