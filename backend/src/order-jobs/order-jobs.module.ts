import { Module } from '@nestjs/common';
import { QueueModule } from '../queue/queue.module';
import { OrderJobsProcessor } from './order-jobs.processor';
import { OrderJobsService } from './order-jobs.service';

@Module({
  imports: [QueueModule],
  providers: [OrderJobsService, OrderJobsProcessor],
})
export class OrderJobsModule {}
