import type { Metadata } from "next";
import { PageHeader } from "@/components/common/section-header";
import { CheckoutView } from "@/components/features/checkout/checkout-view";
import { getAddresses, getPaymentMethods } from "@/lib/api/account";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const [addresses, savedCards] = await Promise.all([getAddresses(), getPaymentMethods()]);

  return (
    <>
      <PageHeader eyebrow="Almost yours" title="Checkout" />
      <div className="container-page py-12">
        <CheckoutView addresses={addresses} savedCards={savedCards} />
      </div>
    </>
  );
}
