import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  applyDecorators,
} from '@nestjs/common';
import {
  ApiHeader,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiResponse,
  ApiParam,
} from '@nestjs/swagger';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import { OptionalAuth } from '../common/decorators/optional-auth.decorator';
import { validationError } from '../common/errors';
import { ApiAuth, ApiData, ApiErrors, E } from '../common/swagger/api-docs';
import {
  AddItemDto,
  CartViewDto,
  MergeDto,
  MergeViewDto,
  PromoDto,
  PromoViewDto,
  UpdateItemDto,
} from './cart.dto';
import { CartService } from './cart.service';
const itemId = new ParseUUIDPipe({
  exceptionFactory: () => validationError('itemId', 'ID dòng giỏ phải là UUID'),
});
const optionalCart = () =>
  applyDecorators(
    OptionalAuth(),
    ApiSecurity('bearer'),
    ApiSecurity({}),
    ApiHeader({
      name: 'X-Cart-Token',
      required: false,
      description: 'Token giỏ Guest do lần thêm đầu tiên cấp',
    }),
  );
@ApiTags('Cart')
@Controller('cart')
export class CartController {
  constructor(private readonly cart: CartService) {}
  @Get()
  @optionalCart()
  @ApiOperation({ summary: 'Xem giỏ hàng' })
  @ApiData(CartViewDto, { status: 200, description: 'Giỏ hàng hiện tại' })
  @ApiErrors(
    E.unauthorized(),
    E.validation(),
    E.notFound('sách hoặc dòng giỏ'),
    E.conflict('Không đủ tồn'),
  )
  @ApiResponse({ status: 410, description: 'Giỏ Guest hết hạn hoặc đã gộp' })
  read(
    @CurrentUser() u: AuthUser | undefined,
    @Headers('x-cart-token') token: string | undefined,
  ) {
    return this.cart.access(u?.id, token, { kind: 'read' });
  }
  @Post('items')
  @optionalCart()
  @ApiOperation({ summary: 'Thêm sách, cộng số lượng' })
  @ApiData(CartViewDto, { status: 201, description: 'Giỏ hàng hiện tại' })
  @ApiErrors(
    E.unauthorized(),
    E.validation(),
    E.notFound('sách hoặc dòng giỏ'),
    E.conflict('Không đủ tồn'),
  )
  @ApiResponse({ status: 410, description: 'Giỏ Guest hết hạn hoặc đã gộp' })
  add(
    @CurrentUser() u: AuthUser | undefined,
    @Headers('x-cart-token') token: string | undefined,
    @Body() dto: AddItemDto,
  ) {
    return this.cart.access(u?.id, token, { kind: 'add', dto });
  }
  @Patch('items/:itemId')
  @optionalCart()
  @ApiOperation({ summary: 'Đặt số lượng hoặc chọn dòng' })
  @ApiData(CartViewDto, { status: 200, description: 'Giỏ hàng hiện tại' })
  @ApiErrors(
    E.unauthorized(),
    E.validation(),
    E.notFound('sách hoặc dòng giỏ'),
    E.conflict('Không đủ tồn'),
  )
  @ApiResponse({ status: 410, description: 'Giỏ Guest hết hạn hoặc đã gộp' })
  @ApiParam({ name: 'itemId', format: 'uuid' })
  patch(
    @CurrentUser() u: AuthUser | undefined,
    @Headers('x-cart-token') token: string | undefined,
    @Param('itemId', itemId) id: string,
    @Body() dto: UpdateItemDto,
  ) {
    return this.cart.access(u?.id, token, { kind: 'update', id, dto });
  }
  @Delete('items/:itemId')
  @optionalCart()
  @ApiOperation({ summary: 'Xóa một dòng' })
  @ApiData(CartViewDto, { status: 200, description: 'Giỏ hàng hiện tại' })
  @ApiErrors(
    E.unauthorized(),
    E.validation(),
    E.notFound('sách hoặc dòng giỏ'),
    E.conflict('Không đủ tồn'),
  )
  @ApiResponse({ status: 410, description: 'Giỏ Guest hết hạn hoặc đã gộp' })
  @ApiParam({ name: 'itemId', format: 'uuid' })
  remove(
    @CurrentUser() u: AuthUser | undefined,
    @Headers('x-cart-token') token: string | undefined,
    @Param('itemId', itemId) id: string,
  ) {
    return this.cart.access(u?.id, token, { kind: 'remove', id });
  }
  @Delete()
  @optionalCart()
  @ApiOperation({ summary: 'Xóa các dòng trong giỏ' })
  @ApiData(CartViewDto, { status: 200, description: 'Giỏ hàng hiện tại' })
  @ApiErrors(
    E.unauthorized(),
    E.validation(),
    E.notFound('sách hoặc dòng giỏ'),
    E.conflict('Không đủ tồn'),
  )
  @ApiResponse({ status: 410, description: 'Giỏ Guest hết hạn hoặc đã gộp' })
  clear(
    @CurrentUser() u: AuthUser | undefined,
    @Headers('x-cart-token') token: string | undefined,
  ) {
    return this.cart.access(u?.id, token, { kind: 'clear' });
  }
  @Post('merge')
  @HttpCode(200)
  @ApiAuth()
  @ApiOperation({ summary: 'Gộp một giỏ Guest vào tài khoản' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'UUID cố định khi thử lại',
  })
  @ApiHeader({ name: 'X-Cart-Token', required: false })
  @ApiData(MergeViewDto, {
    description: 'Giỏ hiện tại và số lượng Guest được nhận khi thiếu tồn',
  })
  @ApiErrors(
    E.unauthorized(),
    E.validation(),
    E.conflict('Key đã dùng với nguồn khác'),
  )
  @ApiResponse({ status: 410, description: 'Giỏ Guest hết hạn hoặc đã gộp' })
  merge(
    @CurrentUser() u: AuthUser,
    @Headers('idempotency-key') key: string | undefined,
    @Headers('x-cart-token') token: string | undefined,
    @Body() dto: MergeDto,
  ) {
    return this.cart.merge(u.id, key, token, dto);
  }
  @Post('promo')
  @HttpCode(200)
  @ApiAuth()
  @ApiOperation({ summary: 'Tính thử mã giảm giá cho các dòng đã chọn' })
  @ApiData(PromoViewDto, { description: 'Giảm giá và tổng sau phí giao hàng' })
  @ApiErrors(
    E.unauthorized(),
    E.validation(),
    E.conflict('Kiểm tra lại tồn kho'),
  )
  promo(@CurrentUser() u: AuthUser, @Body() dto: PromoDto) {
    return this.cart.promo(u.id, dto);
  }
}
