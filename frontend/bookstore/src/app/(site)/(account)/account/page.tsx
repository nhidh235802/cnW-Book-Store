import type { Metadata } from "next";
import Link from "next/link";
import { AccountSection } from "@/components/features/account/account-section";
import { StatCard } from "@/components/features/account/stat-card";
import { OrderAutoRefresh } from "@/components/features/order/order-auto-refresh";
import { OrderCard } from "@/components/features/order/order-card";
import { getAddresses, getCurrentUser, getOrders } from "@/lib/api/account";
import { formatDate } from "@/lib/utils/format-date";
import { formatPrice } from "@/lib/utils/format-price";
import { isOrderOpen } from "@/lib/utils/order-status";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage() {
  const [user, { orders, total: orderCount }, addresses] = await Promise.all([
    getCurrentUser(),
    getOrders(),
    getAddresses(),
  ]);
  const defaultAddress = addresses.find((address) => address.isDefault);
  const received = orders.filter((order) => order.status === "delivered" || order.status === "completed");
  const totalSpent = received.reduce((sum, order) => sum + order.total, 0);
  const booksOwned = received.flatMap((order) => order.items).reduce((sum, item) => sum + item.quantity, 0);

  return (
    <AccountSection
      title={`Welcome back, ${user.fullName}`}
      description={`Member since ${formatDate(user.memberSince)}`}
    >
      <OrderAutoRefresh active={orders.slice(0, 2).some((order) => isOrderOpen(order.status))} />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Orders" value={orderCount} icon="package" />
        <StatCard label="Books collected" value={booksOwned} icon="book-open" />
        <StatCard label="Total spent" value={formatPrice(totalSpent)} icon="credit-card" />
      </div>

      <div className="mt-10 flex items-center justify-between">
        <h2 className="font-serif text-xl">Recent orders</h2>
        <Link href="/account/orders" className="text-xs text-muted hover:text-foreground">
          View all
        </Link>
      </div>
      <div className="mt-4 space-y-3">
        {orders.slice(0, 2).map((order) => (
          <OrderCard key={order.orderNumber} order={order} />
        ))}
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <div className="rounded-sm border border-line bg-surface p-5">
          <p className="eyebrow">Profile</p>
          <p className="mt-3 text-sm">{user.fullName}</p>
          <p className="text-sm text-muted">{user.email}</p>
          <p className="text-sm text-muted">{user.phone}</p>
          <Link href="/account/settings" className="mt-4 inline-block text-xs underline underline-offset-4">
            Edit profile
          </Link>
        </div>
        <div className="rounded-sm border border-line bg-surface p-5">
          <p className="eyebrow">Default address</p>
          {defaultAddress ? (
            <p className="mt-3 text-sm leading-relaxed text-muted">
              {defaultAddress.fullName}
              <br />
              {defaultAddress.line1}
            </p>
          ) : (
            <p className="mt-3 text-sm text-muted">No default address yet.</p>
          )}
          <Link href="/account/addresses" className="mt-4 inline-block text-xs underline underline-offset-4">
            Manage addresses
          </Link>
        </div>
      </div>
    </AccountSection>
  );
}
