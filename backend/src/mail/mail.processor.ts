import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { createTransport, Transporter } from 'nodemailer';
import { MAIL_QUEUE } from '../queue/queue.constants';
import type { MailJob } from './mail.types';
import { render } from './templates';

// Giới hạn tốc độ để không vượt hạn mức của Gmail (khoảng 500 mail/ngày).
@Processor(MAIL_QUEUE, { limiter: { max: 5, duration: 1000 } })
export class MailProcessor extends WorkerHost {
  private readonly logger = new Logger(MailProcessor.name);
  private readonly transporter: Transporter;
  private readonly from: string;

  constructor(config: ConfigService) {
    super();
    this.from = config.getOrThrow<string>('MAIL_FROM');
    this.transporter = createTransport({
      host: config.getOrThrow<string>('MAIL_HOST'),
      port: Number(config.get('MAIL_PORT') ?? 465),
      secure: config.get('MAIL_SECURE') !== 'false',
      auth: {
        user: config.getOrThrow<string>('MAIL_USER'),
        pass: config.getOrThrow<string>('MAIL_PASS'),
      },
    });
  }

  async process(job: Job<MailJob>) {
    const { type, to, data } = job.data;
    const { subject, html } = render(type, data as never);
    // Ném lỗi để BullMQ thử lại theo attempts/backoff đã cấu hình.
    await this.transporter.sendMail({ from: this.from, to, subject, html });
    this.logger.log(`Đã gửi "${type}" tới ${to} (job ${job.id})`);
  }
}
