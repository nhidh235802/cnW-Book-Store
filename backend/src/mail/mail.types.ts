/** Mỗi loại email: dữ liệu truyền vào template. Thêm loại mới ở đây + templates/index.ts. */
export interface MailPayloads {
  otp: { fullName?: string; code: string; purpose: 'verify_email' | 'reset_password'; ttlMinutes: number };
  'order-status': { orderCode: string; statusLabel: string; note?: string };
  'complaint-reply': { complaintCode: string; subject: string; reply: string };
  'review-rejected': { bookTitle: string; reason: string };
  'return-decision': {
    orderCode: string;
    approved: boolean;
    refundAmount?: number;
    note?: string;
  };
  test: { message: string };
}
export type MailType = keyof MailPayloads;

export interface MailJob<T extends MailType = MailType> {
  type: T;
  to: string;
  data: MailPayloads[T];
}
