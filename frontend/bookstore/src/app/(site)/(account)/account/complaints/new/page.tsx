import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountSection } from "@/components/features/account/account-section";
import { ComplaintForm } from "@/components/features/complaint/complaint-form";
import { getOrderByNumber, getOrders } from "@/lib/api/account";
import { formatDate } from "@/lib/utils/format-date";
import type { Order } from "@/types/order";

export const metadata: Metadata = { title: "Gửi khiếu nại" };

const label = (order: Order) => `${order.orderNumber} · ${formatDate(order.date, "short")}`;

// Reads the query string (?order=), so it streams in behind <Suspense>.
async function Form({ searchParams }: { searchParams: PageProps<"/account/complaints/new">["searchParams"] }) {
  const requested = (await searchParams).order;
  const { orders } = await getOrders();
  // The order may be older than the first page of the list.
  const chosen =
    typeof requested === "string"
      ? (orders.find((order) => order.orderNumber === requested) ?? (await getOrderByNumber(requested)))
      : undefined;
  const listed = chosen && !orders.some((order) => order.orderId === chosen.orderId) ? [chosen, ...orders] : orders;

  return (
    <ComplaintForm
      // A different ?order= must reset the form's starting values.
      key={chosen?.orderId ?? "none"}
      orders={listed.map((order) => ({ orderId: order.orderId, label: label(order) }))}
      defaultOrderId={chosen?.orderId}
    />
  );
}

export default function NewComplaintPage({ searchParams }: PageProps<"/account/complaints/new">) {
  return (
    <AccountSection title="Gửi khiếu nại">
      <Suspense fallback={<p className="text-sm text-muted">Đang tải…</p>}>
        <Form searchParams={searchParams} />
      </Suspense>
    </AccountSection>
  );
}
