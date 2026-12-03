import 'reflect-metadata';
import { type INestApplication, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { TokenService } from '../auth/token.service';
import { UserRole } from '../entities';
import { toPage } from '../common/dto/page.dto';
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { createValidationPipe } from '../common/pipes/validation.pipe';
import {
  AuthorsController,
  BooksController,
  CatalogController,
  CategoriesController,
  PublishersController,
} from './catalog.controller';
import { CatalogService } from './catalog.service';

describe('Catalog HTTP and Swagger contract', () => {
  let app: INestApplication;
  const catalog = {
    list: vi.fn(async (q) => toPage([], 0, q)),
    facets: vi.fn(async () => ({ categories: [] })),
    detail: vi.fn(async (slug, userId) => ({
      slug,
      ...(userId ? { isFavorited: true } : {}),
    })),
    categoryTree: vi.fn(async () => []),
    category: vi.fn(async () => ({ id: 'category-id' })),
    author: vi.fn(async () => ({ id: 'author-id' })),
    directory: vi.fn(async (_kind, q) => toPage([], 0, q)),
    related: vi.fn(async () => []),
    bookReviews: vi.fn(async (_slug, q) => toPage([], 0, q)),
    latestReviews: vi.fn(async (q) => toPage([], 0, q)),
    recommendations: vi.fn(async () => []),
    suggestions: vi.fn(async () => ({
      books: [],
      authors: [],
      publishers: [],
    })),
    home: vi.fn(async () => ({
      categories: [],
      bestSellers: [],
      newArrivals: [],
    })),
  };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [
        BooksController,
        CategoriesController,
        AuthorsController,
        PublishersController,
        CatalogController,
      ],
      providers: [{ provide: CatalogService, useValue: catalog }],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(createValidationPipe());
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalGuards(
      new JwtAuthGuard(new Reflector(), {
        verifyAccess: async (token: string) => {
          if (token !== 'good') throw new UnauthorizedException();
          return { sub: 'member', role: UserRole.User, jti: 'jti', exp: 100 };
        },
      } as TokenService),
    );
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
  });

  it('serves all 18 routes to guests with the shared envelope', async () => {
    const id = '00000000-0000-4000-8000-000000000001';
    const paths = [
      'home',
      'books',
      'books/facets',
      'books/best-sellers',
      'books/new-arrivals',
      'books/example',
      'books/example/related',
      'books/example/reviews',
      'reviews?rating=5&hasImage=true&verifiedOnly=false',
      'categories',
      'categories/example',
      'categories/example/books',
      'authors',
      `authors/${id}`,
      `authors/${id}/books`,
      'publishers',
      'search/suggestions?q=sach',
      'recommendations',
    ];
    for (const path of paths) {
      const res = await request(app.getHttpServer()).get(`/api/v1/${path}`);
      expect(res.status, path).toBe(200);
      expect(res.body).toHaveProperty('data');
    }
    expect(catalog.facets).toHaveBeenCalled();
    const res = await request(app.getHttpServer()).get('/api/v1/books');
    expect(res.body.meta).toEqual({
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
    });
  });
  it('passes the optional user to book detail and rejects bad tokens', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/books/example')
      .set('Authorization', 'Bearer good');
    expect(res.body.data.isFavorited).toBe(true);
    const invalid = await request(app.getHttpServer())
      .get('/api/v1/books')
      .set('Authorization', 'Bearer bad');
    expect(invalid.status).toBe(401);
    expect(invalid.body.error.code).toBe('UNAUTHORIZED');
  });
  it('personalises recommendations only for a signed-in visitor', async () => {
    const get = (query = '') =>
      request(app.getHttpServer()).get(`/api/v1/recommendations${query}`);
    await get();
    expect(catalog.recommendations).toHaveBeenLastCalledWith(5, undefined);
    await get('?limit=8').set('Authorization', 'Bearer good');
    expect(catalog.recommendations).toHaveBeenLastCalledWith(8, 'member');
    expect((await get().set('Authorization', 'Bearer bad')).status).toBe(401);
    expect((await get('?limit=21')).status).toBe(422);
  });
  it('returns 422 for invalid UUID, legacy sort and unknown filter', async () => {
    for (const path of [
      'authors/not-uuid',
      'books?sort=newest',
      'books?format=hardcover',
      'books?inStock=no',
    ]) {
      const res = await request(app.getHttpServer()).get(`/api/v1/${path}`);
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details[0]).toMatchObject({
        field: path.startsWith('authors/') ? 'id' : expect.any(String),
        message: expect.any(String),
      });
    }
  });
  it('builds schemas and optional Bearer security for all routes', () => {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().addBearerAuth().build(),
    );
    expect(Object.keys(doc.paths)).toHaveLength(18);
    expect(doc.paths['/api/v1/books']?.get?.security).toEqual(
      expect.arrayContaining([{}, { bearer: [] }]),
    );
    expect(doc.components?.schemas?.BookDetailDto).toBeDefined();
    expect(doc.components?.schemas?.BookFacetsDto).toBeDefined();
    expect(doc.paths['/api/v1/books']?.get?.responses['422']).toBeDefined();
  });
});
