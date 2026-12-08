import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/common/placeholder-page";

export const metadata: Metadata = { title: "Câu hỏi thường gặp" };

export default function FaqPage() {
  return (
    <PlaceholderPage
      eyebrow="Hỗ trợ"
      title="Câu hỏi thường gặp"
      topics={["Đặt hàng và thanh toán", "Giao hàng và tra cứu đơn", "Đổi trả và hoàn tiền", "Tài khoản của bạn"]}
    />
  );
}
