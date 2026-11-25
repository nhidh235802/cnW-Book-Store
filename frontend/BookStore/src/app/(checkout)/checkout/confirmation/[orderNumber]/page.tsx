import type { Metadata } from "next";
import { Suspense } from "react";
import { ButtonLink } from "@/components/common/button";
import { Icon } from "@/components/common/icon";
import { AddressLines } from "@/components/features/address/address-card";
import { OrderSummaryRows } from "@/components/features/cart/cart-view";
import { getOrderConfirmation } from "@/lib/api/account";
import { paymentLabel } from "@/lib/api/mappers";
import { formatDate } from "@/lib/utils/format-date";

export const metadata: Metadata = { title: "Order confirmed" };

type Params = PageProps<"/checkout/confirmation/[orderNumber]">["params"];

async function OrderDetails({ params }: { params: Params }) {
  const orderNumber = decodeURIComponent((await params).orderNumber);
  const order = await getOrderConfirmation(orderNumber);

  if (!order) {
    return (
      <p className="mt-4 text-sm leading-relaxed text-muted">
        Order <span className="font-medium text-foreground">{orderNumber}</span> is being wrapped in archival
        tissue. We’ll email you as soon as it ships.
      </p>
    );
  }

  return (
    <>
      <p className="mt-4 text-sm leading-relaxed text-muted">
        Order <span className="font-medium text-foreground">{order.orderNumber}</span> is being wrapped in archival
        tissue. We’ll email you as soon as it ships.
      </p>
      {order.estimatedDelivery && (
        <p className="mt-2 text-xs text-muted">
          Estimated delivery {formatDate(order.estimatedDelivery.from, "short")} –{" "}
          {formatDate(order.estimatedDelivery.to, "short")}
        </p>
      )}
      <div className="mt-8 grid gap-6 text-left sm:grid-cols-2">
        <div>
          <p className="eyebrow mb-2">Ship to</p>
          <AddressLines
            address={{ ...order.shippingAddress, line2: order.shippingAddress.line2 ?? undefined }}
          />
          <p className="mt-3 text-xs text-muted">Paid with {paymentLabel(order.payment)}</p>
        </div>
        <div>
          <p className="eyebrow mb-2">
            {order.items.reduce((sum, item) => sum + item.quantity, 0)} item(s)
          </p>
          <OrderSummaryRows
            subtotal={order.summary.subtotal}
            shipping={order.summary.shipping}
            tax={order.summary.tax}
            total={order.summary.total}
          />
        </div>
      </div>
    </>
  );
}

export default function ConfirmationPage({ params }: PageProps<"/checkout/confirmation/[orderNumber]">) {
  return (
    <div className="flex flex-1 items-center justify-center bg-cream px-4 py-20">
      <div className="max-w-xl rounded-sm border border-line bg-surface p-10 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-foreground text-white">
          <Icon name="check" size={24} />
        </span>
        <p className="eyebrow mt-6">Thank you</p>
        <h1 className="mt-2 font-serif text-3xl">Your order is confirmed</h1>
        <Suspense fallback={<p className="mt-4 text-sm text-muted">Loading your order…</p>}>
          <OrderDetails params={params} />
        </Suspense>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/account/orders">View orders</ButtonLink>
          <ButtonLink href="/books" variant="secondary">
            Continue shopping
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
