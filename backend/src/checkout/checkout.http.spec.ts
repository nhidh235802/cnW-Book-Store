import 'reflect-metadata';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createValidationPipe } from '../common/pipes/validation.pipe';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { CheckoutController } from './checkout.controller';
import { CheckoutService } from './checkout.service';
describe('Checkout HTTP contract', () => {
  let app: INestApplication;
  const service = {
    methods: vi.fn(() => [{ code: 'banking' }]),
    quote: vi.fn(() => ({ totalAmount: 40000 })),
    place: vi.fn(() => ({ orderNumber: 'DH1' })),
    confirmation: vi.fn(() => ({ orderNumber: 'DH1' })),
    track: vi.fn(() => ({ timeline: [] })),
  };
  beforeAll(async () => {
    const m = await Test.createTestingModule({
      controllers: [CheckoutController],
      providers: [{ provide: CheckoutService, useValue: service }],
    }).compile();
    app = m.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(createValidationPipe());
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.init();
  });
  afterAll(async () => app.close());
  it('exposes five documented routes and validates nested payment and input', async () => {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().addBearerAuth().build(),
    );
    expect(Object.keys(doc.paths)).toHaveLength(5);
    const api = request(app.getHttpServer());
    const payment = { method: 'banking' },
      id = '5ca32eb2-2409-4999-b979-d1988a38ac18';
    await api.get('/api/v1/payment-methods/available').expect(200);
    await api
      .post('/api/v1/checkout/quote')
      .send({ payment: { method: 'card' } })
      .expect(422);
    await api
      .post('/api/v1/checkout/quote')
      .send({ payment, items: [{ bookId: id, quantity: 0 }] })
      .expect(422);
    await api
      .post('/api/v1/checkout/quote')
      .send({ payment, items: [{ bookId: id, quantity: 1 }] })
      .expect(200);
    await api
      .post('/api/v1/orders')
      .send({ payment, idempotencyKey: id, expectedTotal: 40000 })
      .expect(201);
    await api.get('/api/v1/orders/confirmation/DH1?token=example').expect(200);
    await api
      .post('/api/v1/orders/track')
      .send({ orderNumber: 'DH1', email: 'abc@example.com' })
      .expect(200);
  });
});
