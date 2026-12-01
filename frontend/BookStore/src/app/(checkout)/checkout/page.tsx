import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/common/section-header";
import { CheckoutView } from "@/components/features/checkout/checkout-view";
import { getAddresses } from "@/lib/api/account";
import { hasSession } from "@/lib/api/server";

export const metadata: Metadata = { title: "Checkout" };

// Reads the session, so it streams in behind <Suspense>.
async function Checkout() {
  const signedIn = await hasSession();
  return <CheckoutView guest={!signedIn} addresses={signedIn ? await getAddresses() : []} />;
}

export default function CheckoutPage() {
  return (
    <>
      <PageHeader eyebrow="Almost yours" title="Checkout" />
      <div className="container-page py-12">
        <Suspense fallback={<p className="text-sm text-muted">Loading checkout…</p>}>
          <Checkout />
        </Suspense>
      </div>
    </>
  );
}
