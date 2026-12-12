import type { ReactNode } from "react";
import { ChatWidget } from "@/components/features/chat/chat-widget";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";

/** Storefront chrome. The admin area (app/admin) has its own layout and skips it. */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="site-root flex flex-1 flex-col">
      <Header />
      <main className="flex flex-1 flex-col">{children}</main>
      <Footer />
      <ChatWidget />
    </div>
  );
}
