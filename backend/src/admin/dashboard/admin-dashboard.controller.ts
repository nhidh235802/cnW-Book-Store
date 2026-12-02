import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { ApiAuth, ApiData, ApiErrors, E } from '../../common/swagger/api-docs';
import { UserRole } from '../../entities';
import { BestSellerRowDto, RevenuePointDto } from '../reports/admin-reports.dto';
import {
  DashboardLimitQueryDto,
  DashboardRangeQueryDto,
  DashboardSummaryDto,
  DashboardTopSellingQueryDto,
  LowStockRowDto,
  RecentOrderRowDto,
} from './admin-dashboard.dto';
import { AdminDashboardService } from './admin-dashboard.service';

/** Trang tổng quan admin. */
@ApiTags('Admin / Dashboard')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/dashboard')
export class AdminDashboardController {
  constructor(private readonly service: AdminDashboardService) {}

  @Get('summary')
  @ApiOperation({
    summary: '4 thẻ KPI (doanh thu, đơn hàng, khách mới, sách đã bán)',
    description:
      'Doanh thu/sách đã bán tính theo đơn `completed`; đơn hàng tính theo đơn tạo trong range; khách mới là tài khoản đã xác thực email, chưa xóa. `changePct` so với kỳ liền trước cùng độ dài, null nếu kỳ trước = 0.',
  })
  @ApiData(DashboardSummaryDto, { description: '4 thẻ KPI' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  summary(@Query() query: DashboardRangeQueryDto) {
    return this.service.summary(query);
  }

  @Get('sales-chart')
  @ApiOperation({ summary: 'Biểu đồ doanh thu theo thời gian (giống /admin/reports/revenue)' })
  @ApiData(RevenuePointDto, { isArray: true, description: 'Doanh thu theo kỳ' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  salesChart(@Query() query: DashboardRangeQueryDto) {
    return this.service.salesChart(query);
  }

  @Get('recent-orders')
  @ApiOperation({ summary: 'Đơn hàng mới nhất' })
  @ApiData(RecentOrderRowDto, { isArray: true, description: 'Đơn mới nhất' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  recentOrders(@Query() query: DashboardLimitQueryDto) {
    return this.service.recentOrders(query.limit ?? 5);
  }

  @Get('low-stock')
  @ApiOperation({ summary: 'Sách tồn thấp (chưa xóa, chưa ngừng kinh doanh, tồn ≤ ngưỡng; cùng quy tắc với Inventory)' })
  @ApiData(LowStockRowDto, { isArray: true, description: 'Sách tồn thấp' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  lowStock(@Query() query: DashboardLimitQueryDto) {
    return this.service.lowStock(query.limit ?? 10);
  }

  @Get('top-selling')
  @ApiOperation({ summary: 'Top sách bán chạy trong khoảng `from`/`to` (mặc định 30 ngày, như summary)' })
  @ApiData(BestSellerRowDto, { isArray: true, description: 'Top sách bán chạy' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  topSelling(@Query() query: DashboardTopSellingQueryDto) {
    return this.service.topSelling(query);
  }
}
