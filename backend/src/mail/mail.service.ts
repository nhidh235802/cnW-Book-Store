import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { MAIL_QUEUE } from '../queue/queue.constants';
import type { MailJob, MailPayloads, MailType } from './mail.types';

/** Producer: chỉ đẩy job vào hàng đợi, việc gửi thật do MailProcessor làm (có thử lại). */
@Injectable()
export class MailService {
  constructor(@InjectQueue(MAIL_QUEUE) private readonly queue: Queue<MailJob>) {}

  async send<T extends MailType>(type: T, to: string, data: MailPayloads[T]) {
    // Không dùng jobId cố định: hai email cùng loại gửi cho một người vẫn là hai job.
    const job = await this.queue.add(type, { type, to, data } as MailJob);
    return { jobId: job.id };
  }
}
