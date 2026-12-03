import {
  Body,
  Controller,
  HttpCode,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOperation, ApiParam, ApiSecurity, ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import { OptionalAuth } from '../common/decorators/optional-auth.decorator';
import { ApiData, ApiErrors, E } from '../common/swagger/api-docs';
import { CheckoutService } from '../checkout/checkout.service';
import { OrderView } from '../checkout/checkout.views';
import { paymentSimulatorEnabled } from './payments.config';
import { RetryPaymentDto, SimulatePaymentDto } from './payments.dto';
import { PaymentsService } from './payments.service';

@ApiTags('Checkout & Order')
@OptionalAuth()
@ApiSecurity('bearer')
@ApiSecurity({})
@Controller('orders/:orderNumber')
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly checkout: CheckoutService,
    private readonly config: ConfigService,
  ) {}

  @Post('simulate-payment')
  @HttpCode(200)
  @ApiParam({ name: 'orderNumber' })
  @ApiOperation({
    summary: 'Giả lập kết quả chuyển khoản (chỉ khi PAYMENTS_SIMULATOR=true)',
  })
  @ApiData(OrderView, { description: 'Đơn sau khi giả lập' })
  @ApiErrors(
    E.validation(),
    E.conflict('Hết hạn hoặc đơn không còn chờ thanh toán'),
    E.notFound('đơn'),
    E.unauthorized(),
  )
  async simulate(
    @CurrentUser() u: AuthUser | undefined,
    @Param('orderNumber') code: string,
    @Body() d: SimulatePaymentDto,
  ) {
    if (!paymentSimulatorEnabled(this.config))
      throw new NotFoundException('Không tìm thấy đơn');
    await this.checkout.assertAccess(u?.id, code, d.token);
    await this.payments.simulate(code, d.outcome);
    return this.checkout.confirmation(u?.id, code, d.token);
  }

  @Post('retry-payment')
  @HttpCode(200)
  @ApiParam({ name: 'orderNumber' })
  @ApiOperation({
    summary: 'Thanh toán lại sau khi lỗi (giữ QR và hạn cũ)',
  })
  @ApiData(OrderView, { description: 'Đơn đang chờ thanh toán lại' })
  @ApiErrors(
    E.validation(),
    E.conflict('Hết hạn hoặc đơn không còn chờ thanh toán'),
    E.notFound('đơn'),
    E.unauthorized(),
  )
  async retry(
    @CurrentUser() u: AuthUser | undefined,
    @Param('orderNumber') code: string,
    @Body() d: RetryPaymentDto,
  ) {
    await this.checkout.assertAccess(u?.id, code, d.token);
    await this.payments.retry(code);
    return this.checkout.confirmation(u?.id, code, d.token);
  }
}
