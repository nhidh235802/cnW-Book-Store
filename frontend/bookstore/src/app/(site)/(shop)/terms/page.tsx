import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/common/placeholder-page";

export const metadata: Metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return (
    <PlaceholderPage
      eyebrow="Legal"
      title="Terms of Service"
      topics={["Using the shop", "Orders and prices", "Delivery, returns and refunds", "Accounts"]}
    />
  );
}
