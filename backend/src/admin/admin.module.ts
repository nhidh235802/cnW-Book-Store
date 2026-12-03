import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  AuditLog,
  Author,
  Book,
  Category,
  Complaint,
  Coupon,
  Order,
  Publisher,
  Review,
  ReturnRequest,
} from '../entities';
import { UsersModule } from '../users/users.module';
import { AdminAuditLogsController } from './audit/admin-audit.controller';
import { AdminAuditService } from './audit/admin-audit.service';
import { AdminBooksController } from './books/admin-books.controller';
import { AdminBooksService } from './books/admin-books.service';
import { AdminComplaintsController } from './complaints/admin-complaints.controller';
import { AdminComplaintsService } from './complaints/admin-complaints.service';
import { AdminCouponsController } from './coupons/admin-coupons.controller';
import { AdminCouponsService } from './coupons/admin-coupons.service';
import { AdminDashboardController } from './dashboard/admin-dashboard.controller';
import { AdminDashboardService } from './dashboard/admin-dashboard.service';
import { AdminInventoryController } from './inventory/admin-inventory.controller';
import { AdminInventoryService } from './inventory/admin-inventory.service';
import { AdminNotificationsController } from './notifications/admin-notifications.controller';
import { AdminNotificationsService } from './notifications/admin-notifications.service';
import { AdminCustomersController } from './orders/admin-customers.controller';
import { AdminOrdersController } from './orders/admin-orders.controller';
import { AdminOrdersService } from './orders/admin-orders.service';
import { AdminReportsController } from './reports/admin-reports.controller';
import { AdminReportsService } from './reports/admin-reports.service';
import { AdminReturnsController } from './returns/admin-returns.controller';
import { AdminReturnsService } from './returns/admin-returns.service';
import { AdminReviewsController } from './reviews/admin-reviews.controller';
import { AdminReviewsService } from './reviews/admin-reviews.service';
import { AdminSearchController } from './search/admin-search.controller';
import { AdminSearchService } from './search/admin-search.service';
import { AdminStoreSettingsController } from './settings/admin-settings.controller';
import {
  AdminAuthorsController,
  AdminCategoriesController,
  AdminLookupsController,
  AdminPublishersController,
} from './taxonomy/admin-taxonomy.controller';
import { AdminTaxonomyService } from './taxonomy/admin-taxonomy.service';

/** Gom toàn bộ API admin (trừ Admin / Users — ở UsersModule, Admin / Uploads — ở StorageModule). */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Book,
      Category,
      Author,
      Publisher,
      Order,
      Review,
      Coupon,
      Complaint,
      ReturnRequest,
      AuditLog,
    ]),
    UsersModule,
  ],
  controllers: [
    AdminBooksController,
    AdminCategoriesController,
    AdminAuthorsController,
    AdminPublishersController,
    AdminLookupsController,
    AdminOrdersController,
    AdminCustomersController,
    AdminReviewsController,
    AdminInventoryController,
    AdminCouponsController,
    AdminReportsController,
    AdminComplaintsController,
    AdminReturnsController,
    AdminAuditLogsController,
    AdminDashboardController,
    AdminSearchController,
    AdminNotificationsController,
    AdminStoreSettingsController,
  ],
  providers: [
    AdminBooksService,
    AdminTaxonomyService,
    AdminOrdersService,
    AdminReviewsService,
    AdminInventoryService,
    AdminCouponsService,
    AdminReportsService,
    AdminComplaintsService,
    AdminReturnsService,
    AdminAuditService,
    AdminDashboardService,
    AdminSearchService,
    AdminNotificationsService,
  ],
})
export class AdminModule {}
