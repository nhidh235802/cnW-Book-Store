import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Roles } from '../../common/decorators/roles.decorator';
import { ApiAuth, ApiData, ApiErrors, E } from '../../common/swagger/api-docs';
import { UserRole } from '../../entities';
import {
  BestSellerRowDto,
  BestSellersQueryDto,
  CouponReportRowDto,
  ExportReportQueryDto,
  OrdersByStatusDto,
  OrdersOverTimePointDto,
  ReportRangeQueryDto,
  ReportSummaryDto,
  RevenuePointDto,
} from './admin-reports.dto';
import { AdminReportsService } from './admin-reports.service';
import { toCsv } from './csv';

/** A08 Báo cáo. Số liệu cache Redis 180s theo tham số (export dùng chung cache). */
@ApiTags('Admin / Reports')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/reports')
export class AdminReportsController {
  constructor(private readonly service: AdminReportsService) {}

  @Get('summary')
  @ApiOperation({
    summary: 'Tổng quan báo cáo',
    description:
      'Doanh thu chỉ tính đơn `completed` theo `completed_at` (khác draft "đã thanh toán"). `pendingRefundAmount`: tiền hoàn đang chờ khách điền STK (`return_requests.status=approved`).',
  })
  @ApiData(ReportSummaryDto, { description: 'Tổng quan' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  summary(@Query() query: ReportRangeQueryDto) {
    return this.service.summary(query);
  }

  @Get('revenue')
  @ApiOperation({ summary: 'Doanh thu theo thời gian (đơn completed, theo completed_at)' })
  @ApiData(RevenuePointDto, { isArray: true, description: 'Doanh thu theo kỳ' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  revenue(@Query() query: ReportRangeQueryDto) {
    return this.service.revenue(query);
  }

  @Get('orders-by-status')
  @ApiOperation({ summary: 'Số đơn theo trạng thái (đơn tạo trong khoảng, đủ 9 trạng thái)' })
  @ApiData(OrdersByStatusDto, { description: 'Số đơn theo trạng thái' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  ordersByStatus(@Query() query: ReportRangeQueryDto) {
    return this.service.ordersByStatus(query);
  }

  @Get('orders-over-time')
  @ApiOperation({ summary: 'Số đơn theo thời gian (mọi trạng thái, theo created_at)' })
  @ApiData(OrdersOverTimePointDto, { isArray: true, description: 'Số đơn theo kỳ' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  ordersOverTime(@Query() query: ReportRangeQueryDto) {
    return this.service.ordersOverTime(query);
  }

  @Get('best-sellers')
  @ApiOperation({ summary: 'Top sách bán chạy (theo số lượng, đơn completed)' })
  @ApiData(BestSellerRowDto, { isArray: true, description: 'Top sách bán chạy' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  bestSellers(@Query() query: BestSellersQueryDto) {
    return this.service.bestSellers(query);
  }

  @Get('coupons')
  @ApiOperation({ summary: 'Hiệu quả mã giảm giá (không tính lượt đã được hoàn — released_at)' })
  @ApiData(CouponReportRowDto, { isArray: true, description: 'Hiệu quả theo coupon' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  coupons(@Query() query: ReportRangeQueryDto) {
    return this.service.coupons(query);
  }

  @Get('export')
  @ApiOperation({
    summary: 'Xuất báo cáo CSV',
    description:
      '`report=revenue|orders-over-time|orders-by-status|best-sellers|coupons`, cùng `from`/`to`/`groupBy`/`limit` và cùng cache với endpoint tương ứng. Trả file CSV (UTF-8 BOM, mở được bằng Excel). Ô chữ luôn có ngoặc kép; chữ bắt đầu bằng `=`, `+`, `-`, `@` được chèn `\'` phía trước để bảng tính không chạy như công thức.',
  })
  @ApiProduces('text/csv')
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  async export(@Query() query: ExportReportQueryDto, @Res() res: Response) {
    const csv = `\uFEFF${await this.csv(query)}`;
    const from = query.from ?? 'auto';
    const to = query.to ?? 'auto';
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${query.report}-${from}-${to}.csv"`);
    res.send(csv);
  }

  private async csv(query: ExportReportQueryDto): Promise<string> {
    switch (query.report) {
      case 'revenue':
        return toCsv(['period', 'revenue', 'orderCount'], await this.service.revenue(query));
      case 'orders-over-time':
        return toCsv(['period', 'orderCount'], await this.service.ordersOverTime(query));
      case 'orders-by-status': {
        const { counts } = await this.service.ordersByStatus(query);
        const rows = Object.entries(counts).map(([status, count]) => ({ status, count }));
        return toCsv(['status', 'count'], rows);
      }
      case 'best-sellers':
        return toCsv(
          ['bookId', 'title', 'slug', 'coverUrl', 'quantitySold', 'revenue'],
          await this.service.bestSellers(query),
        );
      case 'coupons':
        return toCsv(
          ['code', 'description', 'discountType', 'usedCount', 'totalDiscount'],
          await this.service.coupons(query),
        );
    }
  }
}
