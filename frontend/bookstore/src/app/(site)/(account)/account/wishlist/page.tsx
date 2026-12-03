import type { Metadata } from "next";
import { AccountSection } from "@/components/features/account/account-section";
import { WishlistList } from "@/components/features/wishlist/wishlist-item";

export const metadata: Metadata = { title: "Wishlist" };

export default function WishlistPage() {
  return (
    <AccountSection title="Wishlist" description="Books you’ve set aside for later.">
      <WishlistList />
    </AccountSection>
  );
}
