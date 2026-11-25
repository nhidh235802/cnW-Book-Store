import Link from "next/link";
import { BookCover } from "@/components/common/book-cover";
import { formatDate } from "@/lib/utils/format-date";
import { formatPrice } from "@/lib/utils/format-price";
import { cn } from "@/lib/utils/cn";
import type { Order, OrderStatus } from "@/types/order";

const statusStyles: Record<OrderStatus, string> = {
  processing: "bg-accent-soft text-[#7a5a1f]",
  shipped: "bg-[#e3ecf3] text-[#24506f]",
  delivered: "bg-[#e3efe4] text-[#2f6a3a]",
  cancelled: "bg-[#f4e1dc] text-[#9a3a2a]",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize", statusStyles[status])}>
      {status}
    </span>
  );
}

export function OrderCard({ order }: { order: Order }) {
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <Link
      href={`/account/orders/${order.id}`}
      className="flex flex-col gap-4 rounded-sm border border-line bg-surface p-5 transition-colors hover:border-foreground/40 sm:flex-row sm:items-center"
    >
      <div className="flex -space-x-4">
        {order.items.slice(0, 3).map((item) => (
          <BookCover
            key={item.bookId}
            title={item.title}
            authorName={item.authorName}
            cover={item.cover}
            image={item.coverUrl}
            className="w-12 ring-2 ring-surface"
          />
        ))}
      </div>
      <div className="flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{order.orderNumber}</span>
          <OrderStatusBadge status={order.status} />
        </div>
        <p className="mt-1 text-xs text-muted">
          Placed {formatDate(order.date)} · {itemCount} {itemCount === 1 ? "item" : "items"}
        </p>
      </div>
      <span className="font-semibold">{formatPrice(order.total)}</span>
    </Link>
  );
}
