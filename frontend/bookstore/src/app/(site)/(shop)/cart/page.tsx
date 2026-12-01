import type { Metadata } from "next";
import { PageHeader } from "@/components/common/section-header";
import { CartView } from "@/components/features/cart/cart-view";

export const metadata: Metadata = { title: "Cart" };

export default function CartPage() {
  return (
    <>
      <PageHeader eyebrow="Your selection" title="Shopping Cart" />
      <div className="container-page py-12">
        <CartView />
      </div>
    </>
  );
}
