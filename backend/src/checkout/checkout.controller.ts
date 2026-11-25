import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import { OptionalAuth } from '../common/decorators/optional-auth.decorator';
import { ApiData, ApiErrors, E } from '../common/swagger/api-docs';
import {
  ConfirmationQueryDto,
  PlaceDto,
  QuoteDto,
  TrackDto,
} from './checkout.dto';
import { MethodView, QuoteView, OrderView, TrackView } from './checkout.views';
import { CheckoutService } from './checkout.service';
@ApiTags('Checkout & Order')
@OptionalAuth()
@ApiSecurity('bearer')
@ApiSecurity({})
@Controller()
export class CheckoutController {
  constructor(private readonly checkout: CheckoutService) {}
  @Get('payment-methods/available')
  @ApiOperation({ summary: 'Phương thức thanh toán theo tài khoản' })
  @ApiData(MethodView, {
    description: 'Các phương thức được phép',
    isArray: true,
  })
  methods(@CurrentUser() u?: AuthUser) {
    return this.checkout.methods(u?.id);
  }
  @Post('checkout/quote')
  @HttpCode(200)
  @ApiHeader({ name: 'X-Cart-Token', required: false })
  @ApiOperation({ summary: 'Tính giá các dòng được chọn bằng VND' })
  @ApiData(QuoteView, { description: 'Tạm tính và tổng xác nhận' })
  @ApiErrors(E.validation(), E.conflict('Sách không đủ tồn'), E.unauthorized())
  quote(
    @CurrentUser() u: AuthUser | undefined,
    @Headers('x-cart-token') token: string | undefined,
    @Body() d: QuoteDto,
  ) {
    return this.checkout.quote(u?.id, token, d);
  }
  @Post('orders')
  @ApiHeader({ name: 'X-Cart-Token', required: false })
  @ApiOperation({
    summary: 'Đặt đơn Guest hoặc Member',
    description: 'Gửi lại cùng idempotencyKey và payload nếu mất phản hồi.',
  })
  @ApiData(OrderView, { description: 'Đơn đã tạo', status: 201 })
  @ApiErrors(
    E.validation(),
    E.conflict('Xung đột giá, tồn hoặc key'),
    E.notFound('địa chỉ'),
    E.unauthorized(),
  )
  place(
    @CurrentUser() u: AuthUser | undefined,
    @Headers('x-cart-token') token: string | undefined,
    @Body() d: PlaceDto,
  ) {
    return this.checkout.place(u?.id, token, d);
  }
  @Get('orders/confirmation/:orderNumber')
  @ApiParam({ name: 'orderNumber' })
  @ApiOperation({ summary: 'Xem lại xác nhận đặt hàng' })
  @ApiData(OrderView, { description: 'Thông tin đơn và hạn QR' })
  @ApiErrors(E.notFound('đơn'), E.unauthorized())
  confirmation(
    @CurrentUser() u: AuthUser | undefined,
    @Param('orderNumber') code: string,
    @Query() q: ConfirmationQueryDto,
  ) {
    return this.checkout.confirmation(u?.id, code, q.token);
  }
  @Post('orders/track')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(200)
  @ApiOperation({ summary: 'Tra cứu đơn Guest bằng mã đơn và email' })
  @ApiData(TrackView, { description: 'Trạng thái và lịch sử' })
  @ApiErrors(E.validation(), E.notFound('đơn'))
  track(@Body() d: TrackDto) {
    return this.checkout.track(d);
  }
}
