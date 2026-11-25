import { OrderStatus } from '../entities';
import { validationError } from '../common/errors';

/** Bỏ dấu tiếng Việt + ký tự lạ, nối bằng `-`; dùng sinh slug cho sách/danh mục/tác giả. */
export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, (c) => (c === 'đ' ? 'd' : 'D'))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 250);
}

/** Escape `%`, `_`, `\` để ILIKE tìm đúng nghĩa đen. */
export const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** Nhãn tiếng Việt cho email/hiển thị trạng thái đơn. */
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  [OrderStatus.PendingPayment]: 'Chờ thanh toán',
  [OrderStatus.PendingConfirmation]: 'Chờ xác nhận',
  [OrderStatus.Confirmed]: 'Đã xác nhận',
  [OrderStatus.Shipping]: 'Đang giao',
  [OrderStatus.DeliveryRefused]: 'Không nhận hàng',
  [OrderStatus.Delivered]: 'Đã giao',
  [OrderStatus.Completed]: 'Hoàn tất',
  [OrderStatus.Cancelled]: 'Đã hủy',
  [OrderStatus.Returned]: 'Trả hàng',
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Khoảng ngày báo cáo theo giờ Việt Nam: `from`/`to` dạng `YYYY-MM-DD`,
 * trả về [fromUtc, toUtcExclusive). Thiếu thì mặc định `days` ngày gần nhất (tính cả hôm nay).
 */
export function parseDateRange(
  from: string | undefined,
  to: string | undefined,
  days = 30,
): { from: Date; to: Date } {
  for (const [field, v] of [
    ['from', from],
    ['to', to],
  ] as const) {
    if (v && !DATE_RE.test(v)) throw validationError(field, 'Ngày phải dạng YYYY-MM-DD');
  }
  const VN_OFFSET_MS = 7 * 3600 * 1000;
  // Ngày hiện tại theo giờ VN.
  const todayVn = new Date(Date.now() + VN_OFFSET_MS).toISOString().slice(0, 10);
  const toDay = to ?? todayVn;
  const toExclusive = new Date(new Date(`${toDay}T00:00:00+07:00`).getTime() + 24 * 3600 * 1000);
  const fromDate = from
    ? new Date(`${from}T00:00:00+07:00`)
    : new Date(toExclusive.getTime() - days * 24 * 3600 * 1000);
  if (fromDate.getTime() >= toExclusive.getTime()) {
    throw validationError('from', 'from phải không lớn hơn to');
  }
  return { from: fromDate, to: toExclusive };
}
