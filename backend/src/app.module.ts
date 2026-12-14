import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { ClientThrottlerGuard } from './common/guards/client-throttler.guard';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { validateEnv } from './common/config/env.validation';
import { ALL_ENTITIES } from './entities';
import { HealthModule } from './health/health.module';
import { MailModule } from './mail/mail.module';
import { QueueModule } from './queue/queue.module';
import { RedisModule } from './redis/redis.module';
import { SettingsModule } from './settings/settings.module';
import { StorageModule } from './storage/storage.module';
import { UsersModule } from './users/users.module';
import { CatalogModule } from './catalog/catalog.module';
import { CartModule } from './cart/cart.module';
import { CheckoutModule } from './checkout/checkout.module';
import { AdminModule } from './admin/admin.module';
import { ContentModule } from './content/content.module';
import { MemberModule } from './member/member.module';
import { PaymentsModule } from './payments/payments.module';
import { OrderJobsModule } from './order-jobs/order-jobs.module';
import { ChatbotModule } from './chatbot/chatbot.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    // Giới hạn chung 100 request/phút cho mỗi khách (xem ClientThrottlerGuard); các route nhạy cảm
    // có giới hạn riêng (OTP, đăng nhập).
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.getOrThrow<string>('DATABASE_URL'),
        entities: ALL_ENTITIES,
        // Schema do supabase/migrations quản lý, không để TypeORM tự đồng bộ.
        synchronize: false,
        // Supabase yêu cầu SSL; tắt khi chạy Postgres local (DATABASE_SSL=false).
        ssl:
          config.get<string>('DATABASE_SSL') === 'false'
            ? false
            : { rejectUnauthorized: false },
      }),
    }),
    RedisModule,
    QueueModule,
    SettingsModule,
    StorageModule,
    MailModule,
    AuditModule,
    UsersModule,
    AuthModule,
    HealthModule,
    CatalogModule,
    CartModule,
    CheckoutModule,
    PaymentsModule,
    OrderJobsModule,
    AdminModule,
    ContentModule,
    MemberModule,
    ChatbotModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ClientThrottlerGuard }],
})
export class AppModule {}
