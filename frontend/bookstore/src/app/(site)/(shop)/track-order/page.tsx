import type { Metadata } from "next";
import { PageHeader } from "@/components/common/section-header";
import { TrackOrderForm } from "@/components/features/order/track-order-form";

export const metadata: Metadata = { title: "Track Order" };

export default function TrackOrderPage() {
  return (
    <>
      <PageHeader
        eyebrow="Customer care"
        title="Track Your Order"
        description="For guest orders: enter your order number and the email used at checkout. Signed-in orders are in your account."
      />
      <div className="container-page max-w-3xl py-12">
        <TrackOrderForm />
      </div>
    </>
  );
}
