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
    // Tài khoản mẫu từ seed dùng đuôi .test (tên miền không tồn tại): gửi tới đó chỉ làm Brevo bị bounce.
    if (to.trim().toLowerCase().endsWith('.test')) {
      this.logger.log(`Bỏ qua email "${type}" tới địa chỉ mẫu ${to}`);
      return { jobId: undefined };
    }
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
