import type { MailPayloads, MailType } from '../mail.types';

interface Rendered {
  subject: string;
  html: string;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const layout = (title: string, body: string) => `
<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#222">
  <h2 style="margin:0 0 16px">${escapeHtml(title)}</h2>
  ${body}
  <hr style="border:none;border-top:1px solid #eee;margin:24px 0" />
  <p style="font-size:12px;color:#888">Email tự động từ Book Store, vui lòng không trả lời.</p>
</div>`;

const renderers: { [K in MailType]: (d: MailPayloads[K]) => Rendered } = {
  otp: (d) => {
    const reset = d.purpose === 'reset_password';
    return {
      subject: reset ? 'Mã đặt lại mật khẩu' : 'Mã xác thực email',
      html: layout(
        reset ? 'Đặt lại mật khẩu' : 'Xác thực email',
        `<p>Xin chào ${escapeHtml(d.fullName ?? 'bạn')},</p>
         <p>Mã OTP của bạn:</p>
         <p style="font-size:32px;letter-spacing:8px;font-weight:bold">${escapeHtml(d.code)}</p>
         <p>Mã có hiệu lực trong ${d.ttlMinutes} phút. Không chia sẻ mã này cho bất kỳ ai.</p>`,
      ),
    };
  },
  'order-status': (d) => ({
    subject: `Đơn hàng ${d.orderCode}: ${d.statusLabel}`,
    html: layout(
      `Đơn hàng ${d.orderCode}`,
      `<p>Trạng thái mới: <b>${escapeHtml(d.statusLabel)}</b></p>${
        d.note ? `<p>${escapeHtml(d.note)}</p>` : ''
      }`,
    ),
  }),
  'complaint-reply': (d) => ({
    subject: `Phản hồi khiếu nại ${d.complaintCode}`,
    html: layout(
      `Khiếu nại ${d.complaintCode}`,
      `<p><b>${escapeHtml(d.subject)}</b></p><p>${escapeHtml(d.reply)}</p>`,
    ),
  }),
  'review-rejected': (d) => ({
    subject: 'Đánh giá của bạn không được duyệt',
    html: layout(
      'Đánh giá không được duyệt',
      `<p>Đánh giá của bạn cho sách <b>${escapeHtml(d.bookTitle)}</b> không được duyệt.</p>
       <p>Lý do: ${escapeHtml(d.reason)}</p>`,
    ),
  }),
  'return-decision': (d) => ({
    subject: `Yêu cầu trả hàng đơn ${d.orderCode}: ${d.approved ? 'được duyệt' : 'bị từ chối'}`,
    html: layout(
      `Đơn hàng ${d.orderCode}`,
      d.approved
        ? `<p>Yêu cầu trả hàng của bạn đã được <b>duyệt</b>.</p>
           ${d.refundAmount != null ? `<p>Số tiền hoàn: <b>${d.refundAmount.toLocaleString('vi-VN')}đ</b> (không gồm phí vận chuyển).</p>` : ''}
           <p>Vui lòng vào mục "Hàng đã giao" để điền thông tin tài khoản ngân hàng nhận hoàn tiền.</p>
           ${d.note ? `<p>Ghi chú: ${escapeHtml(d.note)}</p>` : ''}`
        : `<p>Yêu cầu trả hàng của bạn đã bị <b>từ chối</b>.</p>
           ${d.note ? `<p>Lý do: ${escapeHtml(d.note)}</p>` : ''}`,
    ),
  }),
  test: (d) => ({
    subject: 'Email thử Book Store',
    html: layout('Email thử', `<p>${escapeHtml(d.message)}</p>`),
  }),
};

export function render<T extends MailType>(type: T, data: MailPayloads[T]): Rendered {
  return (renderers[type] as (d: MailPayloads[T]) => Rendered)(data);
}
