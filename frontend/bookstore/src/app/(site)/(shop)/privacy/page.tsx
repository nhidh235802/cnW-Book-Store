import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/common/placeholder-page";

export const metadata: Metadata = { title: "Chính sách quyền riêng tư" };

export default function PrivacyPage() {
  return (
    <PlaceholderPage
      eyebrow="Pháp lý"
      title="Chính sách quyền riêng tư"
      topics={["Thông tin chúng tôi thu thập", "Cách chúng tôi sử dụng thông tin", "Thời gian lưu trữ", "Lựa chọn của bạn"]}
    />
  );
}
