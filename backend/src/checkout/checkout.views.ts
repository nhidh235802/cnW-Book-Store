import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
export class MethodView {
  @ApiProperty() code: string;
  @ApiProperty() name: string;
}
class ItemView {
  @ApiProperty() bookId: string;
  @ApiProperty() title: string;
  @ApiProperty({ type: String, nullable: true }) coverUrl: string | null;
  @ApiProperty() quantity: number;
  @ApiProperty() unitPrice: number;
  @ApiProperty() lineTotal: number;
}
class Totals {
  @ApiProperty() subtotal: number;
  @ApiProperty() discountAmount: number;
  @ApiProperty() shippingFee: number;
  @ApiProperty() totalAmount: number;
  @ApiProperty({ type: [ItemView] }) items: ItemView[];
}
export class QuoteView extends Totals {
  @ApiProperty({ example: 'VND' }) currency: string;
}
export class OrderView extends Totals {
  @ApiProperty() orderId: string;
  @ApiProperty() orderNumber: string;
  @ApiProperty() status: string;
  @ApiProperty() recipientName: string;
  @ApiProperty() recipientPhone: string;
  @ApiProperty() shippingAddress: string;
  @ApiProperty() method: string;
  @ApiProperty() paymentStatus: string;
  @ApiProperty({ type: String, nullable: true }) transferRef: string | null;
  @ApiProperty({ type: String, nullable: true }) qrCodeUrl: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  expiresAt: Date | null;
  @ApiProperty() qrExpired: boolean;
  @ApiProperty({ description: 'Bật nút thanh toán giả (chỉ môi trường test)' })
  paymentSimulator: boolean;
  @ApiPropertyOptional() trackingToken?: string;
}
class EventView {
  @ApiProperty() status: string;
  @ApiProperty() at: Date;
}
export class TrackView {
  @ApiProperty() orderNumber: string;
  @ApiProperty() status: string;
  @ApiProperty({ type: [EventView] }) timeline: EventView[];
}
