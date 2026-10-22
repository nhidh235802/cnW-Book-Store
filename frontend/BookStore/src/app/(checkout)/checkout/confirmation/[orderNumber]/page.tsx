import type { Metadata } from "next";
import { Suspense } from "react";
import { ButtonLink } from "@/components/common/button";
import { Icon } from "@/components/common/icon";

export const metadata: Metadata = { title: "Order confirmed" };

async function OrderNumber({ params }: { params: PageProps<"/checkout/confirmation/[orderNumber]">["params"] }) {
  const { orderNumber } = await params;
  return <span className="font-medium text-foreground">{decodeURIComponent(orderNumber)}</span>;
}

export default function ConfirmationPage({ params }: PageProps<"/checkout/confirmation/[orderNumber]">) {
  return (
    <div className="flex flex-1 items-center justify-center bg-cream px-4 py-20">
      <div className="max-w-lg rounded-sm border border-line bg-surface p-10 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-foreground text-white">
          <Icon name="check" size={24} />
        </span>
        <p className="eyebrow mt-6">Thank you</p>
        <h1 className="mt-2 font-serif text-3xl">Your order is confirmed</h1>
        <p className="mt-4 text-sm leading-relaxed text-muted">
          Order{" "}
          <Suspense fallback={<span>…</span>}>
            <OrderNumber params={params} />
          </Suspense>{" "}
          is being wrapped in archival tissue. We’ll email you as soon as it ships.
        </p>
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
