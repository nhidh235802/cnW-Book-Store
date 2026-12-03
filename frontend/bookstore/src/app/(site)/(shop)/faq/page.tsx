import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/common/placeholder-page";

export const metadata: Metadata = { title: "FAQ" };

export default function FaqPage() {
  return (
    <PlaceholderPage
      eyebrow="Help"
      title="Frequently Asked Questions"
      topics={["Ordering and payment", "Delivery and tracking", "Returns and refunds", "Your account"]}
    />
  );
}
