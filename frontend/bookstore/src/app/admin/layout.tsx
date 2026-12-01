import type { Metadata } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";

const inter = Inter({ variable: "--font-inter", subsets: ["latin", "vietnamese"] });

export const metadata: Metadata = {
  title: { absolute: "Bookstore Admin", template: "%s · Bookstore Admin" },
  robots: { index: false, follow: false },
};

/** Admin shell: no storefront header/footer, and the .admin-root class switches on the admin palette. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <div className={`${inter.variable} admin-root flex flex-1 flex-col`}>{children}</div>;
}
