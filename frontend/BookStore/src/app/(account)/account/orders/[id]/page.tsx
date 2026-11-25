import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookCover } from "@/components/common/book-cover";
import { Icon } from "@/components/common/icon";
import { AddressLines } from "@/components/features/address/address-card";
import { OrderSummaryRows } from "@/components/features/cart/cart-view";
import { OrderStatusBadge } from "@/components/features/order/order-card";
import { OrderTimeline } from "@/components/features/order/order-timeline";
import { getOrderById } from "@/lib/api/account";
import { formatDate } from "@/lib/utils/format-date";
import { formatPrice } from "@/lib/utils/format-price";

export const metadata: Metadata = { title: "Order" };

// Reads URL params, so it streams in behind <Suspense> (keeps navigation instant).
async function OrderDetailPageContent({ params }: { params: PageProps<"/account/orders/[id]">["params"] }) {
  const order = await getOrderById((await params).id);
  if (!order) notFound();

  return (
    <section>
      <Link href="/account/orders" className="inline-flex items-center gap-1 text-xs text-muted hover:text-foreground">
        <Icon name="chevron-left" size={12} /> All orders
      </Link>
      <div className="mt-4 mb-6 flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-3xl">Order {order.orderNumber}</h1>
        <OrderStatusBadge status={order.status} />
      </div>
      <p className="-mt-4 mb-8 text-sm text-muted">Placed {formatDate(order.date)}</p>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <ul className="divide-y divide-line rounded-sm border border-line bg-surface px-5">
            {order.items.map((item) => (
              <li key={`${item.bookId}-${item.format}`} className="flex items-center gap-4 py-4">
                <Link href={`/books/${item.bookId}`} className="w-14 shrink-0">
                  <BookCover title={item.title} authorName={item.authorName} cover={item.cover} image={item.coverUrl} />
                </Link>
                <div className="flex-1">
                  <Link href={`/books/${item.bookId}`} className="font-serif hover:underline">
                    {item.title}
                  </Link>
                  <p className="text-xs text-muted">
                    {item.authorName}
                    {item.format && ` · ${item.format}`} · Qty {item.quantity}
                  </p>
                </div>
                <span className="text-sm">{formatPrice(item.price * item.quantity)}</span>
              </li>
            ))}
          </ul>
          {order.timeline.length > 0 && (
            <div className="rounded-sm border border-line bg-surface p-5">
              <p className="eyebrow mb-5">Shipment</p>
              <OrderTimeline steps={order.timeline} />
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-sm border border-line bg-surface p-5">
            <OrderSummaryRows
              subtotal={order.subtotal}
              shipping={order.shipping}
              discount={order.discount}
              tax={order.tax}
              total={order.total}
            />
          </div>
          <div className="rounded-sm border border-line bg-surface p-5">
            <p className="eyebrow mb-3">Ship to</p>
            <AddressLines address={order.shippingAddress} />
            {order.shippingMethod && <p className="mt-3 text-xs text-muted">{order.shippingMethod}</p>}
          </div>
          <div className="rounded-sm border border-line bg-surface p-5">
            <p className="eyebrow mb-2">Payment</p>
            <p className="text-sm capitalize">{order.paymentSummary}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function OrderDetailPage({ params }: PageProps<"/account/orders/[id]">) {
  return (
    <Suspense fallback={<p className="container-page py-12 text-sm text-muted">Loading…</p>}>
      <OrderDetailPageContent params={params} />
    </Suspense>
  );
}
