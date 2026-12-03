import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../entities';
import {
  ApiAuth,
  ApiData,
  ApiErrors,
  ApiPaged,
  E,
} from '../common/swagger/api-docs';
import { MessageDto } from '../common/swagger/message.dto';
import { UserProfileDto } from '../users/dto/user-profile.dto';
import { MemberAccountService } from './member-account.service';
import { MemberOrdersService } from './member-orders.service';
import { MemberContentService } from './member-content.service';
import { MemberReturnsService } from './member-returns.service';
import {
  AddressCreateDto,
  AddressUpdateDto,
  BankCreateDto,
  BankUpdateDto,
  ProfileUpdateDto,
  MemberIdDto,
  BookIdDto,
  OrderNumberDto,
  MemberPageDto,
  MemberOrdersQueryDto,
  MemberReviewsQueryDto,
  MemberComplaintsQueryDto,
  MemberReturnsQueryDto,
  TransactionsQueryDto,
  ReviewCreateDto,
  ComplaintCreateDto,
  ReturnCreateDto,
  RefundDto,
} from './member.dto';
import {
  AddressView,
  BankView,
  MemberOrderView,
  MemberOrderDetailView,
  FavoriteView,
  FavoriteStateView,
  MemberReviewView,
  MemberComplaintView,
  MemberComplaintDetailView,
  MemberReturnView,
  MemberReturnDetailView,
  TransactionView,
} from './member.views';

@ApiTags('Member / Hồ sơ & sổ địa chỉ')
@ApiAuth()
@ApiErrors(
  E.unauthorized(),
  E.validation(),
  E.notFound('dữ liệu thuộc tài khoản hiện tại'),
  E.conflict('Trùng dữ liệu hoặc trạng thái không cho phép thao tác'),
)
@Controller('users/me')
export class MemberAccountController {
  constructor(private readonly accounts: MemberAccountService) {}

  @Patch('')
  @ApiOperation({ summary: 'Cập nhật hồ sơ' })
  @ApiData(UserProfileDto, { description: 'Cập nhật hồ sơ', status: 200 })
  updateProfile(@CurrentUser() u: AuthUser, @Body() dto: ProfileUpdateDto) {
    return this.accounts.updateProfile(u.id, dto);
  }

  @Get('addresses')
  @ApiOperation({ summary: 'Sổ địa chỉ' })
  @ApiData(AddressView, {
    description: 'Sổ địa chỉ',
    status: 200,
    isArray: true,
  })
  addresses(@CurrentUser() u: AuthUser) {
    return this.accounts.addresses(u.id);
  }

  @Post('addresses')
  @ApiOperation({ summary: 'Thêm địa chỉ' })
  @ApiData(AddressView, { description: 'Thêm địa chỉ', status: 201 })
  addAddress(@CurrentUser() u: AuthUser, @Body() dto: AddressCreateDto) {
    return this.accounts.writeAddress(u.id, dto);
  }

  @Patch('addresses/:id')
  @ApiOperation({ summary: 'Sửa địa chỉ' })
  @ApiData(AddressView, { description: 'Sửa địa chỉ', status: 200 })
  editAddress(
    @CurrentUser() u: AuthUser,
    @Body() dto: AddressUpdateDto,
    @Param() p: MemberIdDto,
  ) {
    return this.accounts.writeAddress(u.id, dto, p.id);
  }

  @Delete('addresses/:id')
  @ApiOperation({ summary: 'Xóa địa chỉ' })
  @ApiData(MessageDto, { description: 'Xóa địa chỉ', status: 200 })
  deleteAddress(@CurrentUser() u: AuthUser, @Param() p: MemberIdDto) {
    return this.accounts.deleteAddress(u.id, p.id);
  }

  @Patch('addresses/:id/default')
  @ApiOperation({ summary: 'Đặt mặc định' })
  @ApiData(AddressView, { description: 'Đặt mặc định', status: 200 })
  defaultAddress(@CurrentUser() u: AuthUser, @Param() p: MemberIdDto) {
    return this.accounts.writeAddress(u.id, { isDefault: true }, p.id);
  }

  @Get('bank-accounts')
  @ApiOperation({ summary: 'Sổ ngân hàng' })
  @ApiData(BankView, {
    description: 'Sổ ngân hàng',
    status: 200,
    isArray: true,
  })
  banks(@CurrentUser() u: AuthUser) {
    return this.accounts.banks(u.id);
  }

  @Post('bank-accounts')
  @ApiOperation({ summary: 'Thêm tài khoản ngân hàng' })
  @ApiData(BankView, { description: 'Thêm tài khoản ngân hàng', status: 201 })
  addBank(@CurrentUser() u: AuthUser, @Body() dto: BankCreateDto) {
    return this.accounts.writeBank(u.id, dto);
  }

  @Patch('bank-accounts/:id')
  @ApiOperation({ summary: 'Sửa tài khoản ngân hàng' })
  @ApiData(BankView, { description: 'Sửa tài khoản ngân hàng', status: 200 })
  editBank(
    @CurrentUser() u: AuthUser,
    @Body() dto: BankUpdateDto,
    @Param() p: MemberIdDto,
  ) {
    return this.accounts.writeBank(u.id, dto, p.id);
  }

  @Delete('bank-accounts/:id')
  @ApiOperation({ summary: 'Xóa tài khoản ngân hàng' })
  @ApiData(MessageDto, { description: 'Xóa tài khoản ngân hàng', status: 200 })
  deleteBank(@CurrentUser() u: AuthUser, @Param() p: MemberIdDto) {
    return this.accounts.deleteBank(u.id, p.id);
  }

  @Patch('bank-accounts/:id/default')
  @ApiOperation({ summary: 'Đặt ngân hàng mặc định' })
  @ApiData(BankView, { description: 'Đặt ngân hàng mặc định', status: 200 })
  defaultBank(@CurrentUser() u: AuthUser, @Param() p: MemberIdDto) {
    return this.accounts.writeBank(u.id, { isDefault: true }, p.id);
  }
}

@ApiTags('Member / Đơn hàng & giao dịch')
@ApiAuth()
@ApiErrors(
  E.unauthorized(),
  E.validation(),
  E.notFound('dữ liệu thuộc tài khoản hiện tại'),
  E.conflict('Trùng dữ liệu hoặc trạng thái không cho phép thao tác'),
)
@Controller('users/me')
export class MemberOrdersController {
  constructor(private readonly orders: MemberOrdersService) {}

  @Get('orders')
  @ApiOperation({ summary: 'Danh sách đơn của tôi' })
  @ApiPaged(MemberOrderView, 'Danh sách đơn của tôi')
  list(@CurrentUser() u: AuthUser, @Query() q: MemberOrdersQueryDto) {
    return this.orders.list(u.id, q);
  }

  @Get('orders/:orderNumber')
  @ApiOperation({ summary: 'Chi tiết đơn của tôi' })
  @ApiData(MemberOrderDetailView, {
    description: 'Chi tiết đơn của tôi',
    status: 200,
  })
  detail(@CurrentUser() u: AuthUser, @Param() p: OrderNumberDto) {
    return this.orders.detail(u.id, p.orderNumber);
  }

  @Post('orders/:orderNumber/complete')
  @HttpCode(200)
  @ApiOperation({ summary: 'Hoàn tất đơn đã giao' })
  @ApiData(MemberOrderDetailView, {
    description: 'Hoàn tất đơn đã giao',
    status: 200,
  })
  complete(@CurrentUser() u: AuthUser, @Param() p: OrderNumberDto) {
    return this.orders.complete(u.id, p.orderNumber);
  }

  @Get('transactions')
  @ApiOperation({ summary: 'Lịch sử thanh toán và hoàn tiền' })
  @ApiPaged(TransactionView, 'Lịch sử thanh toán và hoàn tiền')
  transactions(@CurrentUser() u: AuthUser, @Query() q: TransactionsQueryDto) {
    return this.orders.transactions(u.id, q);
  }
}

@ApiTags('Member / Yêu thích, review & khiếu nại')
@ApiAuth()
@ApiErrors(
  E.unauthorized(),
  E.validation(),
  E.notFound('dữ liệu thuộc tài khoản hiện tại'),
  E.conflict('Trùng dữ liệu hoặc trạng thái không cho phép thao tác'),
)
@Controller('users/me')
export class MemberContentController {
  constructor(private readonly content: MemberContentService) {}

  @Get('favorites')
  @ApiOperation({ summary: 'Danh sách yêu thích' })
  @ApiPaged(FavoriteView, 'Danh sách yêu thích')
  favorites(@CurrentUser() u: AuthUser, @Query() q: MemberPageDto) {
    return this.content.favorites(u.id, q);
  }

  @Put('favorites/:bookId')
  @ApiOperation({ summary: 'Thêm yêu thích' })
  @ApiData(FavoriteStateView, { description: 'Thêm yêu thích', status: 200 })
  favorite(@CurrentUser() u: AuthUser, @Param() p: BookIdDto) {
    return this.content.favorite(u.id, p.bookId, true);
  }

  @Delete('favorites/:bookId')
  @ApiOperation({ summary: 'Bỏ yêu thích' })
  @ApiData(FavoriteStateView, { description: 'Bỏ yêu thích', status: 200 })
  unfavorite(@CurrentUser() u: AuthUser, @Param() p: BookIdDto) {
    return this.content.favorite(u.id, p.bookId, false);
  }

  @Get('reviews')
  @ApiOperation({ summary: 'Review của tôi' })
  @ApiPaged(MemberReviewView, 'Review của tôi')
  reviews(@CurrentUser() u: AuthUser, @Query() q: MemberReviewsQueryDto) {
    return this.content.reviews(u.id, q);
  }

  @Get('reviews/:id')
  @ApiOperation({ summary: 'Chi tiết review của tôi' })
  @ApiData(MemberReviewView, {
    description: 'Chi tiết review của tôi',
    status: 200,
  })
  review(@CurrentUser() u: AuthUser, @Param() p: MemberIdDto) {
    return this.content.review(u.id, p.id);
  }

  @Post('complaints')
  @ApiOperation({ summary: 'Gửi khiếu nại' })
  @ApiData(MemberComplaintDetailView, {
    description: 'Gửi khiếu nại',
    status: 201,
  })
  createComplaint(@CurrentUser() u: AuthUser, @Body() dto: ComplaintCreateDto) {
    return this.content.createComplaint(u.id, dto);
  }

  @Get('complaints')
  @ApiOperation({ summary: 'Danh sách khiếu nại' })
  @ApiPaged(MemberComplaintView, 'Danh sách khiếu nại')
  complaints(@CurrentUser() u: AuthUser, @Query() q: MemberComplaintsQueryDto) {
    return this.content.complaints(u.id, q);
  }

  @Get('complaints/:id')
  @ApiOperation({ summary: 'Chi tiết khiếu nại' })
  @ApiData(MemberComplaintDetailView, {
    description: 'Chi tiết khiếu nại',
    status: 200,
  })
  complaint(@CurrentUser() u: AuthUser, @Param() p: MemberIdDto) {
    return this.content.complaint(u.id, p.id);
  }
}

@ApiTags('Member / Yêu thích, review & khiếu nại')
@ApiAuth()
@ApiErrors(
  E.unauthorized(),
  E.validation(),
  E.notFound('dữ liệu thuộc tài khoản hiện tại'),
  E.conflict('Trùng dữ liệu hoặc trạng thái không cho phép thao tác'),
)
@Roles(UserRole.User)
@Controller('books')
export class MemberReviewsController {
  constructor(private readonly content: MemberContentService) {}

  @Post(':bookId/reviews')
  @ApiOperation({ summary: 'Gửi review (không bắt buộc mua hàng)' })
  @ApiData(MemberReviewView, {
    description: 'Gửi review (không bắt buộc mua hàng)',
    status: 201,
  })
  create(
    @CurrentUser() u: AuthUser,
    @Body() dto: ReviewCreateDto,
    @Param() p: BookIdDto,
  ) {
    return this.content.createReview(u.id, p.bookId, dto);
  }
}

@ApiTags('Member / Trả hàng & hoàn tiền')
@ApiAuth()
@ApiErrors(
  E.unauthorized(),
  E.validation(),
  E.notFound('dữ liệu thuộc tài khoản hiện tại'),
  E.conflict('Trùng dữ liệu hoặc trạng thái không cho phép thao tác'),
)
@Controller('users/me/return-requests')
export class MemberReturnsController {
  constructor(private readonly returns: MemberReturnsService) {}

  @Post('')
  @ApiOperation({ summary: 'Yêu cầu trả toàn bộ đơn' })
  @ApiData(MemberReturnDetailView, {
    description: 'Yêu cầu trả toàn bộ đơn',
    status: 201,
  })
  create(@CurrentUser() u: AuthUser, @Body() dto: ReturnCreateDto) {
    return this.returns.create(u.id, dto);
  }

  @Get('')
  @ApiOperation({ summary: 'Danh sách yêu cầu trả hàng' })
  @ApiPaged(MemberReturnView, 'Danh sách yêu cầu trả hàng')
  list(@CurrentUser() u: AuthUser, @Query() q: MemberReturnsQueryDto) {
    return this.returns.list(u.id, q);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Chi tiết yêu cầu trả hàng' })
  @ApiData(MemberReturnDetailView, {
    description: 'Chi tiết yêu cầu trả hàng',
    status: 200,
  })
  detail(@CurrentUser() u: AuthUser, @Param() p: MemberIdDto) {
    return this.returns.detail(u.id, p.id);
  }

  @Post(':id/refund')
  @HttpCode(200)
  @ApiOperation({ summary: 'Gửi thông tin và hoàn tiền mô phỏng' })
  @ApiData(MemberReturnDetailView, {
    description: 'Gửi thông tin và hoàn tiền mô phỏng',
    status: 200,
  })
  refund(
    @CurrentUser() u: AuthUser,
    @Body() dto: RefundDto,
    @Param() p: MemberIdDto,
  ) {
    return this.returns.refund(u.id, p.id, dto);
  }
}
