import type { Metadata } from "next";
import { PageHeader } from "@/components/common/section-header";
import { TrackOrderForm } from "@/components/features/order/track-order-form";

export const metadata: Metadata = { title: "Tra cứu đơn hàng" };

export default function TrackOrderPage() {
  return (
    <>
      <PageHeader
        eyebrow="Chăm sóc khách hàng"
        title="Tra cứu đơn hàng"
        description="Với đơn hàng không đăng nhập, hãy nhập mã đơn và email đã dùng khi thanh toán. Đơn hàng khi đăng nhập có trong tài khoản của bạn."
      />
      <div className="container-page max-w-3xl py-12">
        <TrackOrderForm />
      </div>
    </>
  );
}
