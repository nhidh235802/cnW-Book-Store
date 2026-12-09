import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { MAIL_QUEUE } from '../queue/queue.constants';
import type { MailJob, MailPayloads, MailType } from './mail.types';

/** Producer: chỉ đẩy job vào hàng đợi, việc gửi thật do MailProcessor làm (có thử lại). */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(@InjectQueue(MAIL_QUEUE) private readonly queue: Queue<MailJob>) {}

  async send<T extends MailType>(type: T, to: string, data: MailPayloads[T]) {
    // Không dùng jobId cố định: hai email cùng loại gửi cho một người vẫn là hai job.
    try {
      const job = await this.queue.add(type, { type, to, data } as MailJob);
      this.logger.log(`Đã đưa email "${type}" tới ${to} vào hàng đợi (job ${job.id})`);
      return { jobId: job.id };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Không thể đưa email "${type}" tới ${to} vào hàng đợi Redis: ${message}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }
}
