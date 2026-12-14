import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookCover } from "@/components/common/book-cover";
import { Icon } from "@/components/common/icon";
import { AddressLines } from "@/components/features/address/address-card";
import { OrderSummaryRows } from "@/components/features/cart/cart-view";
import { OrderAutoRefresh } from "@/components/features/order/order-auto-refresh";
import { OrderStatusBadge } from "@/components/features/order/order-card";
import { BankTransferCard } from "@/components/features/order/bank-transfer-card";
import { OrderTimeline } from "@/components/features/order/order-timeline";
import { OrderActions } from "@/components/features/order/order-actions";
import { ReturnPanel } from "@/components/features/order/return-panel";
import { getBankAccounts, getOrderByNumber, getReturnRequest } from "@/lib/api/account";
import { formatDate } from "@/lib/utils/format-date";
import { formatPrice } from "@/lib/utils/format-price";
import { isOrderOpen } from "@/lib/utils/order-status";

export const metadata: Metadata = { title: "Đơn hàng" };

// Reads URL params, so it streams in behind <Suspense> (keeps navigation instant).
async function OrderDetailPageContent({ params }: { params: PageProps<"/account/orders/[id]">["params"] }) {
  const order = await getOrderByNumber((await params).id);
  if (!order) notFound();
  const returnRequest = order.returnRequestId ? await getReturnRequest(order.returnRequestId) : undefined;
  // Only needed to prefill the refund form.
  const bankAccounts = order.needsRefundForm ? await getBankAccounts() : [];

  return (
    <section>
      <OrderAutoRefresh active={isOrderOpen(order.status)} />
      <Link href="/account/orders" className="inline-flex items-center gap-1 text-xs text-muted hover:text-foreground">
        <Icon name="chevron-left" size={12} /> Tất cả đơn hàng
      </Link>
      <div className="mt-4 mb-6 flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-3xl">Đơn hàng {order.orderNumber}</h1>
        <OrderStatusBadge status={order.status} />
      </div>
      <p className="-mt-4 mb-8 text-sm text-muted">Đặt ngày {formatDate(order.date)}</p>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-6">
          {returnRequest && <ReturnPanel request={returnRequest} bankAccounts={bankAccounts} />}
          {(order.canComplete || order.canRequestReturn) && (
            <OrderActions
              orderId={order.orderId}
              orderNumber={order.orderNumber}
              canComplete={order.canComplete}
              canRequestReturn={order.canRequestReturn}
              returnDeadline={order.returnDeadline}
            />
          )}
          <ul className="divide-y divide-line rounded-sm border border-line bg-surface px-5">
            {order.items.map((item) => (
              <li key={item.bookId} className="flex items-center gap-4 py-4">
                <div className="w-14 shrink-0">
                  <BookCover title={item.title} authorName="" cover={item.cover} image={item.coverUrl} />
                </div>
                <div className="min-w-0 flex-1 break-words">
                  <p className="font-serif">{item.title}</p>
                  <p className="text-xs text-muted">Số lượng: {item.quantity}</p>
                </div>
                <span className="text-sm">{formatPrice(item.price * item.quantity)}</span>
              </li>
            ))}
          </ul>
          {order.timeline.length > 0 && (
            <div className="rounded-sm border border-line bg-surface p-5">
              <p className="eyebrow mb-5">Lịch sử đơn hàng</p>
              <OrderTimeline steps={order.timeline} />
            </div>
          )}
        </div>

        <div className="space-y-4">
          {order.transfer && <BankTransferCard transfer={order.transfer} />}
          <div className="rounded-sm border border-line bg-surface p-5">
            <OrderSummaryRows
              subtotal={order.subtotal}
              shipping={order.shipping}
              discount={order.discount}
              total={order.total}
            />
          </div>
          <div className="rounded-sm border border-line bg-surface p-5">
            <p className="eyebrow mb-3">Địa chỉ giao hàng</p>
            <AddressLines address={order.shippingAddress} />
          </div>
          <div className="rounded-sm border border-line bg-surface p-5">
            <p className="eyebrow mb-2">Thanh toán</p>
            <p className="text-sm">{order.paymentSummary}</p>
          </div>
          <Link
            href={`/account/complaints/new?order=${order.orderNumber}`}
            className="inline-block text-xs text-muted underline underline-offset-4 hover:text-foreground"
          >
            Báo cáo vấn đề về đơn hàng này
          </Link>
        </div>
      </div>
    </section>
  );
}

export default function OrderDetailPage({ params }: PageProps<"/account/orders/[id]">) {
  return (
    <Suspense fallback={<p className="container-page py-12 text-sm text-muted">Đang tải…</p>}>
      <OrderDetailPageContent params={params} />
    </Suspense>
  );
}
