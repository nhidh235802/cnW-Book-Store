import 'reflect-metadata';
import { RequestMethod, type Type } from '@nestjs/common';
import { METHOD_METADATA, MODULE_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { describe, expect, it } from 'vitest';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { CartModule } from './cart/cart.module';
import { CatalogModule } from './catalog/catalog.module';
import { CheckoutModule } from './checkout/checkout.module';
import { ContentModule } from './content/content.module';
import { HealthModule } from './health/health.module';
import { MemberModule } from './member/member.module';
import { PaymentsModule } from './payments/payments.module';
import { SettingsModule } from './settings/settings.module';
import { StorageModule } from './storage/storage.module';
import { UsersModule } from './users/users.module';

const MODULES = [
  AdminModule,
  AuthModule,
  CartModule,
  CatalogModule,
  CheckoutModule,
  ContentModule,
  HealthModule,
  MemberModule,
  PaymentsModule,
  SettingsModule,
  StorageModule,
  UsersModule,
];

const list = (value: string | string[] | undefined) => (Array.isArray(value) ? value : [value ?? '']);

/** Mọi route dạng `GET books/:/reviews` (tên tham số không phân biệt được hai route). */
function routes() {
  const controllers = MODULES.flatMap(
    (module) => (Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, module) ?? []) as Type[],
  );
  return controllers.flatMap((controller) =>
    Object.getOwnPropertyNames(controller.prototype).flatMap((name) => {
      const handler = Object.getOwnPropertyDescriptor(controller.prototype, name)?.value as object | undefined;
      if (typeof handler !== 'function') return [];
      const method = Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod | undefined;
      if (method === undefined) return [];
      return list(Reflect.getMetadata(PATH_METADATA, controller)).flatMap((base) =>
        list(Reflect.getMetadata(PATH_METADATA, handler)).map((path) => {
          const shape = `${base}/${path}`.split('/').filter(Boolean).join('/').replace(/:[^/]+/g, ':');
          return { route: `${RequestMethod[method]} ${shape}`, handler: `${controller.name}.${name}` };
        }),
      );
    }),
  );
}

describe('Routes', () => {
  it('are each declared by one handler only (the first module loaded would silently win)', () => {
    const handlers = new Map<string, string[]>();
    for (const { route, handler } of routes()) handlers.set(route, [...(handlers.get(route) ?? []), handler]);

    expect(handlers.size).toBeGreaterThan(100);
    expect([...handlers].filter(([, names]) => names.length > 1)).toEqual([]);
  });
});
