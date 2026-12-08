import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/common/placeholder-page";

export const metadata: Metadata = { title: "Điều khoản dịch vụ" };

export default function TermsPage() {
  return (
    <PlaceholderPage
      eyebrow="Pháp lý"
      title="Điều khoản dịch vụ"
      topics={["Sử dụng cửa hàng", "Đơn hàng và giá cả", "Giao hàng, đổi trả và hoàn tiền", "Tài khoản"]}
    />
  );
}
