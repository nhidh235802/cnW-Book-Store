import Link from "next/link";
import { BookCover } from "@/components/common/book-cover";
import { formatDate } from "@/lib/utils/format-date";
import { formatPrice } from "@/lib/utils/format-price";
import { cn } from "@/lib/utils/cn";
import type { Order, OrderStatus } from "@/types/order";

const PENDING = "bg-accent-soft text-[#7a5a1f]";
const MOVING = "bg-[#e3ecf3] text-[#24506f]";
const DONE = "bg-[#e3efe4] text-[#2f6a3a]";
const STOPPED = "bg-[#f4e1dc] text-[#9a3a2a]";

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: "Chờ thanh toán",
  pending_confirmation: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  shipping: "Đang giao hàng",
  delivery_refused: "Giao hàng không thành công",
  delivered: "Đã giao hàng",
  completed: "Hoàn tất",
  cancelled: "Đã hủy",
  returned: "Đã trả hàng",
};

const statusStyles: Record<OrderStatus, string> = {
  pending_payment: PENDING,
  pending_confirmation: PENDING,
  confirmed: MOVING,
  shipping: MOVING,
  delivered: DONE,
  completed: DONE,
  delivery_refused: STOPPED,
  cancelled: STOPPED,
  returned: STOPPED,
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-medium", statusStyles[status])}>
      {STATUS_LABELS[status]}
    </span>
  );
}

export function OrderCard({ order }: { order: Order }) {
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <Link
      href={`/account/orders/${order.orderNumber}`}
      className="flex flex-col gap-4 rounded-sm border border-line bg-surface p-5 transition-colors hover:border-foreground/40 sm:flex-row sm:items-center"
    >
      <div className="flex -space-x-4">
        {order.items.slice(0, 3).map((item) => (
          // Sized by a wrapper: BookCover itself always fills its parent's width.
          <div key={item.bookId} className="w-12 shrink-0 ring-2 ring-surface">
            <BookCover title={item.title} authorName="" cover={item.cover} image={item.coverUrl} sizes="48px" />
          </div>
        ))}
      </div>
      <div className="flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{order.orderNumber}</span>
          <OrderStatusBadge status={order.status} />
          {order.needsRefundForm && (
            <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-medium", PENDING)}>
              Cần thông tin hoàn tiền
            </span>
          )}
        </div>
        <p className="mt-1 text-xs text-muted">
          Đặt ngày {formatDate(order.date)} · {itemCount} sản phẩm
        </p>
      </div>
      <span className="font-semibold">{formatPrice(order.total)}</span>
    </Link>
  );
}
