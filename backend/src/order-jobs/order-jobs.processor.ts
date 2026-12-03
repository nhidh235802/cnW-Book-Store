import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { ORDER_JOBS_QUEUE } from '../queue/queue.constants';
import { OrderJobsService } from './order-jobs.service';

/** Quét mỗi 30 giây: đơn có thể bị hủy trễ tối đa chừng đó, thanh toán vẫn tự kiểm tra `expires_at`. */
export const SWEEP_EVERY_MS = 30_000;
const SCHEDULER_ID = 'order-sweep';

// autorun: false → chỉ chạy worker khi ORDER_JOBS_ENABLED=true (đọc được sau khi nạp .env).
@Processor(ORDER_JOBS_QUEUE, { autorun: false })
export class OrderJobsProcessor
  extends WorkerHost
  implements OnApplicationBootstrap
{
  private readonly logger = new Logger(OrderJobsProcessor.name);

  constructor(
    @InjectQueue(ORDER_JOBS_QUEUE) private readonly queue: Queue,
    private readonly jobs: OrderJobsService,
    private readonly config: ConfigService,
  ) {
    super();
  }

  onApplicationBootstrap() {
    if (this.config.get<string>('ORDER_JOBS_ENABLED') !== 'true') {
      this.logger.log('Job đơn hàng đang tắt (ORDER_JOBS_ENABLED)');
      return;
    }
    // Không await: Redis chậm không được chặn API khởi động.
    void this.start().catch((error: Error) =>
      this.logger.error(`Không khởi động được job đơn hàng: ${error.message}`),
    );
  }

  private async start() {
    await this.jobs.enabledAt();
    await this.queue.upsertJobScheduler(
      SCHEDULER_ID,
      { every: SWEEP_EVERY_MS },
      { name: 'sweep', opts: { removeOnComplete: 10, removeOnFail: 50 } },
    );
    // run() chỉ kết thúc khi worker đóng.
    void this.worker
      .run()
      .catch((error: Error) =>
        this.logger.error(`Worker job đơn hàng dừng: ${error.message}`),
      );
    this.logger.log(`Job đơn hàng đã bật, quét mỗi ${SWEEP_EVERY_MS / 1000}s`);
  }

  async process() {
    const result = await this.jobs.sweep();
    if (result.expired || result.refused || result.completed)
      this.logger.log(
        `Hủy hết hạn: ${result.expired}, hoàn kho không nhận: ${result.refused}, tự hoàn tất: ${result.completed}`,
      );
    return result;
  }
}
