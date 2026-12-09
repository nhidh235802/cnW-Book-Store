import type { Metadata } from "next";
import { PageHeader } from "@/components/common/section-header";
import { CartView } from "@/components/features/cart/cart-view";

export const metadata: Metadata = { title: "Giỏ hàng" };

export default function CartPage() {
  return (
    <>
      <PageHeader eyebrow="Sách bạn đã chọn" title="Giỏ hàng" />
      <div className="container-page py-12">
        <CartView />
      </div>
    </>
  );
}
