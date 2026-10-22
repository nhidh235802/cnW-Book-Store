import type { Metadata } from "next";
import { Suspense } from "react";
import { Button } from "@/components/common/button";
import { Icon } from "@/components/common/icon";
import { Field } from "@/components/common/input";
import { PageHeader } from "@/components/common/section-header";
import { OrderStatusBadge } from "@/components/features/order/order-card";
import { findOrder } from "@/lib/api/account";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/format-date";
import type { OrderStatus } from "@/types/order";

export const metadata: Metadata = { title: "Track Order" };

const steps: { status: OrderStatus; label: string }[] = [
  { status: "processing", label: "Order placed" },
  { status: "shipped", label: "Shipped" },
  { status: "delivered", label: "Delivered" },
];

async function TrackingResult({ searchParams }: { searchParams: PageProps<"/track-order">["searchParams"] }) {
  const params = await searchParams;
  const orderNumber = String(params.order ?? "");
  const email = String(params.email ?? "");

  return (
    <>
      <form className="grid gap-4 rounded-sm border border-line bg-surface p-6 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label="Order number" name="order" placeholder="BK-23981" defaultValue={orderNumber} required />
        <Field label="Email" name="email" type="email" placeholder="you@example.com" defaultValue={email} required />
        <Button type="submit" size="lg">
          Track
        </Button>
      </form>
      {orderNumber && <Tracking orderNumber={orderNumber} email={email} />}
    </>
  );
}

async function Tracking({ orderNumber, email }: { orderNumber: string; email: string }) {
  const order = await findOrder(orderNumber, email);

  if (!order) {
    return (
      <p className="mt-8 rounded-[3px] bg-cream px-4 py-3 text-sm text-muted">
        We couldn’t find an order matching those details. Please check the order number and email.
      </p>
    );
  }

  const reached = steps.findIndex((step) => step.status === order.status);

  return (
    <div className="mt-8 rounded-sm border border-line bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium">{order.orderNumber}</p>
          <p className="text-xs text-muted">Placed {formatDate(order.date)}</p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>
      <ol className="mt-8 grid grid-cols-3">
        {steps.map((step, i) => (
          <li key={step.status} className="relative flex flex-col items-center text-center">
            {i > 0 && (
              <span
                className={cn("absolute top-4 right-1/2 h-px w-full", i <= reached ? "bg-foreground" : "bg-line")}
              />
            )}
            <span
              className={cn(
                "relative flex size-8 items-center justify-center rounded-full border",
                i <= reached ? "border-foreground bg-foreground text-white" : "border-line bg-surface text-muted",
              )}
            >
              <Icon name={i === 1 ? "truck" : i === 2 ? "check" : "package"} size={14} />
            </span>
            <span className="mt-2 text-xs">{step.label}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function TrackOrderPage({ searchParams }: PageProps<"/track-order">) {
  return (
    <>
      <PageHeader
        eyebrow="Customer care"
        title="Track Your Order"
        description="Enter your order number and the email used at checkout. Try BK-23981 with reader@cnwbooks.com."
      />
      <div className="container-page max-w-3xl py-12">
        <Suspense fallback={null}>
          <TrackingResult searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
