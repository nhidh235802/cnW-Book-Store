import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { ApiAuth, ApiData, ApiErrors, E } from '../../common/swagger/api-docs';
import { UserRole } from '../../entities';
import { AdminSearchQueryDto, AdminSearchResultDto } from './admin-search.dto';
import { AdminSearchService } from './admin-search.service';

/** Tìm nhanh toàn cục (sách, đơn hàng, người dùng). */
@ApiTags('Admin / Search')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/search')
export class AdminSearchController {
  constructor(private readonly service: AdminSearchService) {}

  @Get()
  @ApiOperation({
    summary: 'Tìm nhanh toàn cục',
    description:
      '`q` tối thiểu 2 ký tự sau khi bỏ khoảng trắng đầu/cuối. Sách: tên, slug, tác giả. Đơn: mã, người nhận, SĐT, email guest, tên/email tài khoản. Khách hàng (không gồm admin): tên, email, SĐT. Mỗi nhóm tối đa 5 kết quả.',
  })
  @ApiData(AdminSearchResultDto, { description: 'Kết quả tìm nhanh theo 3 nhóm' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  search(@Query() query: AdminSearchQueryDto) {
    return this.service.search(query.q);
  }
}
