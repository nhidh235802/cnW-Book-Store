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

/**
 * Quy tắc "sắp hết hàng" DUY NHẤT của admin (Inventory và Dashboard cùng dùng): chưa xóa, còn kinh doanh
 * (kể cả đang ẩn) và tồn ≤ ngưỡng chung — gồm cả sách đã hết. "Hết hàng" là tập con có tồn = 0.
 * `alias` là bí danh bảng `books`, `limit` là biểu thức/tham số SQL của ngưỡng.
 */
export const lowStockSql = (alias: string, limit: string) =>
  `${alias}.deleted_at is null and ${alias}.status <> 'discontinued' and ${alias}.stock <= ${limit}`;

/**
 * "Khách mới" (Dashboard và Reports cùng dùng): tài khoản `user` tạo trong [$1, $2), đã xác thực email và
 * chưa bị xóa. Tài khoản bị khóa sau khi xác thực vẫn tính. Áp dụng trên bảng `users`.
 */
export const NEW_CUSTOMERS_SQL = `select count(*)::int as n from users
  where role = 'user' and email_verified_at is not null and deleted_at is null
    and created_at >= $1 and created_at < $2`;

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
const DAY_MS = 24 * 3600 * 1000;

/** `YYYY-MM-DD` phải là ngày có thật (không nhận 2026-13-01, và không tự cuốn 2026-02-31 sang tháng sau). */
function assertRealDate(field: string, value: string | undefined) {
  if (!value) return;
  const ok =
    DATE_RE.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
  if (!ok) throw validationError(field, 'Ngày phải dạng YYYY-MM-DD và là ngày có thật');
}

/**
 * Khoảng ngày báo cáo theo giờ Việt Nam: `from`/`to` dạng `YYYY-MM-DD`,
 * trả về [fromUtc, toUtcExclusive). Thiếu thì mặc định `days` ngày gần nhất (tính cả hôm nay).
 */
export function parseDateRange(
  from: string | undefined,
  to: string | undefined,
  days = 30,
): { from: Date; to: Date } {
  assertRealDate('from', from);
  assertRealDate('to', to);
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

/**
 * Lọc danh sách theo ngày tạo: mỗi đầu mút tùy chọn và độc lập (chỉ `from` = từ ngày đó trở đi,
 * chỉ `to` = đến hết ngày đó). Khác `parseDateRange`, không tự điền khoảng mặc định.
 * Trả về [from, toExclusive) theo giờ Việt Nam; thiếu đầu nào thì để undefined.
 */
export function parseOptionalRange(
  from: string | undefined,
  to: string | undefined,
): { from?: Date; to?: Date } {
  assertRealDate('from', from);
  assertRealDate('to', to);
  const start = from ? new Date(`${from}T00:00:00+07:00`) : undefined;
  const end = to ? new Date(new Date(`${to}T00:00:00+07:00`).getTime() + DAY_MS) : undefined;
  if (start && end && start.getTime() >= end.getTime()) {
    throw validationError('from', 'from phải không lớn hơn to');
  }
  return { from: start, to: end };
}
