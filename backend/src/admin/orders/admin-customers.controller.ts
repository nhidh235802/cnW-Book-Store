import { Controller, Get, NotFoundException, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { PageQueryDto } from '../../common/dto/page.dto';
import { ApiAuth, ApiData, ApiErrors, ApiPaged, E } from '../../common/swagger/api-docs';
import { UserRole } from '../../entities';
import { UsersService } from '../../users/users.service';
import { AdminOrderRowDto } from './admin-orders.dto';
import { AdminOrdersService } from './admin-orders.service';

const uuidPipe = new ParseUUIDPipe({ errorHttpStatusCode: 422 });
const idParam = () => ApiParam({ name: 'id', format: 'uuid', description: 'Id người dùng' });

class CustomerStatsDto {
  @ApiProperty({ description: 'Tổng số đơn đã đặt' }) orderCount: number;
  @ApiProperty({ description: 'Số đơn đã hoàn tất' }) completedCount: number;
  @ApiProperty({ description: 'Tổng chi tiêu — chỉ tính đơn `completed`' }) totalSpent: number;
  @ApiProperty({ nullable: true }) lastOrderAt: Date | null;
}

/** Bổ sung cho A09: lịch sử đơn và tổng quan mua hàng của một khách (Customer Detail). */
@ApiTags('Admin / Users')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/users')
export class AdminCustomersController {
  constructor(
    private readonly orders: AdminOrdersService,
    private readonly users: UsersService,
  ) {}

  private async ensureUser(id: string) {
    if (!(await this.users.findById(id))) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }
  }

  @Get(':id/orders')
  @idParam()
  @ApiOperation({ summary: 'Lịch sử đơn hàng của một khách' })
  @ApiPaged(AdminOrderRowDto, 'Trang đơn hàng của khách (không lặp lại object customer)')
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('người dùng'), E.validation({}))
  async userOrders(@Param('id', uuidPipe) id: string, @Query() query: PageQueryDto) {
    await this.ensureUser(id);
    return this.orders.ordersOfUser(id, query);
  }

  @Get(':id/stats')
  @idParam()
  @ApiOperation({
    summary: 'Tổng quan mua hàng của một khách',
    description: '`totalSpent` chỉ tính đơn `completed` (doanh thu chốt theo dbV2).',
  })
  @ApiData(CustomerStatsDto, { description: 'Tổng quan mua hàng' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('người dùng'), E.validation({}))
  async userStats(@Param('id', uuidPipe) id: string) {
    await this.ensureUser(id);
    return this.orders.userStats(id);
  }
}
