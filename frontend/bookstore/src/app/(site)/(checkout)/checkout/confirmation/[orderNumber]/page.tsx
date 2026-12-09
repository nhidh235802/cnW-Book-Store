import type { Metadata } from "next";
import { Suspense } from "react";
import { ButtonLink } from "@/components/common/button";
import { Icon } from "@/components/common/icon";
import { AddressLines } from "@/components/features/address/address-card";
import { OrderSummaryRows } from "@/components/features/cart/cart-view";
import { BankTransferCard } from "@/components/features/order/bank-transfer-card";
import { OrderAutoRefresh } from "@/components/features/order/order-auto-refresh";
import { getOrderConfirmation } from "@/lib/api/account";
import { paymentSummary, pendingTransfer } from "@/lib/api/mappers";
import { hasSession } from "@/lib/api/server";

// The URL of a guest order carries its access token: keep it out of search engines and Referer headers.
export const metadata: Metadata = { title: "Đơn hàng của bạn", robots: { index: false }, referrer: "no-referrer" };

type Props = PageProps<"/checkout/confirmation/[orderNumber]">;

async function OrderDetails({ params, searchParams }: Props) {
  const orderNumber = decodeURIComponent((await params).orderNumber);
  const { token } = await searchParams;
  const guestToken = typeof token === "string" ? token : undefined;
  const order = await getOrderConfirmation(orderNumber, guestToken);

  if (!order) {
    return (
      <>
        <h1 className="font-serif text-3xl">Không tìm thấy đơn hàng</h1>
        <p className="mt-4 text-sm leading-relaxed text-muted">
          Không tìm thấy đơn hàng này hoặc liên kết đã hết hạn. Bạn vẫn có thể tra cứu bằng mã đơn hàng
          và email.
        </p>
        <ButtonLink href="/track-order" size="sm" className="mt-6">
          Tra cứu đơn hàng
        </ButtonLink>
      </>
    );
  }

  const transfer = pendingTransfer(order);
  // Only a bank transfer that was never paid gets an order cancelled.
  const cancelled = order.status === "cancelled";

  return (
    <>
      {order.status === "pending_payment" && !order.qrExpired && <OrderAutoRefresh active />}
      {!cancelled && (
        <>
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-foreground text-white">
            <Icon name="check" size={24} />
          </span>
          <p className="eyebrow mt-6">Cảm ơn bạn</p>
        </>
      )}
      <h1 className="mt-2 font-serif text-3xl">{cancelled ? "Đơn hàng đã bị hủy" : "Đặt hàng thành công"}</h1>
      <p className="mt-4 text-sm leading-relaxed text-muted">
        Đơn hàng <span className="font-medium text-foreground">{order.orderNumber}</span>.{" "}
        {cancelled
          ? "Đơn hàng chưa được thanh toán đúng hạn. Nếu bạn đã thanh toán, vui lòng liên hệ và cung cấp mã đơn hàng này."
          : transfer
            ? "Vui lòng hoàn tất chuyển khoản theo thông tin bên dưới."
            : "Chúng tôi sẽ gửi email cập nhật tình trạng đơn hàng cho bạn."}
      </p>
      {transfer && (
        <div className="mt-8">
          <BankTransferCard transfer={transfer} token={guestToken} />
        </div>
      )}
      <div className="mt-8 grid gap-6 text-left sm:grid-cols-2">
        <div>
          <p className="eyebrow mb-2">Địa chỉ giao hàng</p>
          <AddressLines
            address={{ fullName: order.recipientName, phone: order.recipientPhone, line1: order.shippingAddress }}
          />
          <p className="mt-3 text-xs text-muted">{paymentSummary(order)}</p>
        </div>
        <div>
          <p className="eyebrow mb-2">{order.items.reduce((sum, item) => sum + item.quantity, 0)} sản phẩm</p>
          <OrderSummaryRows
            subtotal={order.subtotal}
            shipping={order.shippingFee}
            discount={order.discountAmount}
            total={order.totalAmount}
          />
        </div>
      </div>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {(await hasSession()) && <ButtonLink href="/account/orders">Xem đơn hàng</ButtonLink>}
        <ButtonLink href="/books" variant="secondary">
          Tiếp tục mua sắm
        </ButtonLink>
      </div>
    </>
  );
}

export default function ConfirmationPage({ params, searchParams }: Props) {
  return (
    <div className="flex flex-1 items-center justify-center bg-cream px-4 py-20">
      <div className="w-full max-w-xl rounded-sm border border-line bg-surface p-6 text-center sm:p-10">
        <Suspense fallback={<p className="text-sm text-muted">Đang tải đơn hàng…</p>}>
          <OrderDetails params={params} searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
