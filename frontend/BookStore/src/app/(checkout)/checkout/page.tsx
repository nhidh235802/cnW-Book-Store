import type { Metadata } from "next";
import { PageHeader } from "@/components/common/section-header";
import { CheckoutView } from "@/components/features/checkout/checkout-view";
import { getAddresses } from "@/lib/api/account";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const addresses = await getAddresses();

  return (
    <>
      <PageHeader eyebrow="Almost yours" title="Checkout" />
      <div className="container-page py-12">
        <CheckoutView defaultAddress={addresses.find((address) => address.isDefault)} />
      </div>
    </>
  );
}
