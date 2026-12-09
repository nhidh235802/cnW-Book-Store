import type { Metadata } from "next";
import { AccountSection } from "@/components/features/account/account-section";
import { WishlistList } from "@/components/features/wishlist/wishlist-item";

export const metadata: Metadata = { title: "Danh sách yêu thích" };

export default function WishlistPage() {
  return (
    <AccountSection title="Danh sách yêu thích" description="Những cuốn sách bạn đã lưu để xem sau.">
      <WishlistList />
    </AccountSection>
  );
}
