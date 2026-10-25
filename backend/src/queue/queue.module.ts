import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { MAIL_QUEUE, ORDER_JOBS_QUEUE } from './queue.constants';

const queues = BullModule.registerQueue(
  {
    name: MAIL_QUEUE,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: 100,
      removeOnFail: 500,
    },
  },
  { name: ORDER_JOBS_QUEUE },
);

@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        // BullMQ tự tạo kết nối riêng từ URL (cần maxRetriesPerRequest: null).
        connection: { url: config.getOrThrow<string>('REDIS_URL') },
      }),
    }),
    queues,
  ],
  exports: [queues],
})
export class QueueModule {}
