import {
  BadRequestException,
  Controller,
  Headers,
  HttpCode,
  Post,
  Res,
  ServiceUnavailableException,
  UnauthorizedException,
  Body,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';
import type { Response } from 'express';
import { Public } from '../common/decorators/public.decorator';
import { PaymentsService } from './payments.service';

const ORDER_CODE = /\bDH\d+\b/i;

/** Endpoint nhận transaction notifications từ SePay; dùng API Key theo cấu hình webhook SePay. */
@Controller('webhooks/sepay')
export class SepayWebhookController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Post()
  @HttpCode(200)
  async receive(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: unknown,
    @Res() response: Response,
  ) {
    const apiKey = this.config.get<string>('SEPAY_WEBHOOK_API_KEY');
    if (!apiKey?.trim())
      throw new ServiceUnavailableException('Webhook SePay chưa được cấu hình');

    const expected = Buffer.from(`Apikey ${apiKey.trim()}`);
    const actual = Buffer.from(authorization ?? '');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
      throw new UnauthorizedException('Webhook SePay không hợp lệ');

    if (!body || typeof body !== 'object' || Array.isArray(body))
      throw new BadRequestException('Payload SePay không hợp lệ');

    const payload = body as Record<string, unknown>;
    const transactionId = payload.id;
    const id =
      typeof transactionId === 'string' || typeof transactionId === 'number'
        ? String(transactionId)
        : '';
    const amount =
      typeof payload.transferAmount === 'number'
        ? payload.transferAmount
        : typeof payload.transferAmount === 'string' &&
            payload.transferAmount.trim()
          ? Number(payload.transferAmount)
          : NaN;

    if (!id || id.length > 100 || !Number.isSafeInteger(amount) || amount < 0)
      throw new BadRequestException(
        'Thiếu mã giao dịch hoặc số tiền không hợp lệ',
      );

    // Chỉ xử lý tiền vào. SePay có thể được cấu hình chỉ gửi giao dịch tiền vào;
    // nếu có gửi cả hai chiều thì tiền ra được xác nhận thành công nhưng bỏ qua.
    if (payload.transferType === 'in') {
      const candidates = [payload.code, payload.content, payload.description];
      const transferRef =
        candidates
          .filter((value): value is string => typeof value === 'string')
          .map((value) => value.match(ORDER_CODE)?.[0]?.toUpperCase())
          .find((value): value is string => Boolean(value)) ?? null;

      await this.payments.applyBankTransaction({
        gatewayTransactionId: id,
        transferRef,
        amount,
        payload,
      });
    }

    // Trả JSON nguyên dạng theo contract SePay, không bọc { data: ... } như API nội bộ.
    return response.status(200).json({ success: true });
  }
}
