import type { Metadata } from "next";
import { AccountSection } from "@/components/features/account/account-section";
import { WishlistList } from "@/components/features/wishlist/wishlist-item";
import { getAllBooks } from "@/lib/api/catalog";

export const metadata: Metadata = { title: "Wishlist" };

export default async function WishlistPage() {
  const books = await getAllBooks();

  return (
    <AccountSection title="Wishlist" description="Books you’ve set aside for later.">
      <WishlistList books={books} />
    </AccountSection>
  );
}
