import { Module } from '@nestjs/common';
import { CheckoutModule } from '../checkout/checkout.module';
import { PaymentsController } from './payments.controller';
import { SepayWebhookController } from './sepay-webhook.controller';
import { PaymentsService } from './payments.service';

@Module({
  imports: [CheckoutModule],
  controllers: [PaymentsController, SepayWebhookController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
