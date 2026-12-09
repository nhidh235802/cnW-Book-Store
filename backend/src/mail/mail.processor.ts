import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { MAIL_QUEUE } from '../queue/queue.constants';
import type { MailJob } from './mail.types';
import { render } from './templates';

// Gửi qua HTTPS API; giới hạn tốc độ để giảm nguy cơ chạm rate limit của provider.
@Processor(MAIL_QUEUE, { limiter: { max: 5, duration: 1000 } })
export class MailProcessor extends WorkerHost {
  private readonly logger = new Logger(MailProcessor.name);
  private readonly apiKey: string;
  private readonly senderEmail: string;
  private readonly senderName: string;

  constructor(config: ConfigService) {
    super();
    this.apiKey = config.getOrThrow<string>('BREVO_API_KEY').trim();
    this.senderEmail = config.getOrThrow<string>('BREVO_SENDER_EMAIL').trim();
    this.senderName =
      config.get<string>('BREVO_SENDER_NAME')?.trim() || 'Book Store';
  }

  async process(job: Job<MailJob>) {
    const { type, to, data } = job.data;
    const attempt = job.attemptsMade + 1;
    const maxAttempts = job.opts.attempts ?? 1;
    this.logger.log(
      `Bắt đầu gửi "${type}" tới ${to} (job ${job.id}, lần thử ${attempt}/${maxAttempts})`,
    );

    const { subject, html } = render(type, data as never);

    let response: Response;
    try {
      // Ném lỗi để BullMQ thử lại theo attempts/backoff đã cấu hình.
      response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'api-key': this.apiKey,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          sender: { name: this.senderName, email: this.senderEmail },
          to: [{ email: to }],
          subject,
          htmlContent: html,
        }),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Lỗi kết nối tới Brevo API khi gửi "${type}" tới ${to} (job ${job.id}): ${reason}`,
      );
      throw error;
    }

    const bodyText = await response.text();
    if (!response.ok) {
      const errorMessage = `Brevo email API failed (${response.status}): ${bodyText.slice(0, 1000)}`;
      this.logger.error(
        `Brevo từ chối gửi "${type}" tới ${to} (job ${job.id}): ${errorMessage}`,
      );
      throw new Error(errorMessage);
    }

    this.logger.log(
      `Đã gửi "${type}" tới ${to} (job ${job.id}, response=${bodyText.slice(0, 200)})`,
    );
  }

  @OnWorkerEvent('ready')
  onReady() {
    this.logger.log(
      `Mail worker sẵn sàng (sender=${this.senderEmail}, name="${this.senderName}")`,
    );
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<MailJob> | undefined, error: Error) {
    const target = job ? `"${job.data.type}" tới ${job.data.to} (job ${job.id})` : 'unknown job';
    const attempts = job ? `${job.attemptsMade}/${job.opts.attempts ?? 1}` : '?';
    this.logger.error(
      `Job gửi mail thất bại [${target}, lần thử ${attempts}]: ${error.message}`,
      error.stack,
    );
  }

  @OnWorkerEvent('error')
  onError(error: Error) {
    this.logger.error(
      `Mail worker gặp lỗi Redis/BullMQ: ${error.message}`,
      error.stack,
    );
  }
}
