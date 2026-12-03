import type { ConfigService } from '@nestjs/config';

/** Nút thanh toán giả để test cục bộ; chỉ bật khi đặt đúng `PAYMENTS_SIMULATOR=true`. */
export const paymentSimulatorEnabled = (config: ConfigService) =>
  config.get<string>('PAYMENTS_SIMULATOR') === 'true';

/** Ảnh QR giữ chỗ (frontend/bookstore/public) khi bật simulator mà chưa cấu hình SePay. */
export const PLACEHOLDER_QR_URL = '/placeholder-qr.svg';
