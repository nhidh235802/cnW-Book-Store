import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AccountSection } from "@/components/features/account/account-section";
import { Pagination } from "@/components/features/book/pagination";
import { getTransactions } from "@/lib/api/account";
import type { TransactionDto } from "@/lib/api/dto";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/format-date";
import { formatPrice } from "@/lib/utils/format-price";

export const metadata: Metadata = { title: "Transactions" };

const PATH = "/account/transactions";

const FILTERS: { kind?: TransactionDto["kind"]; label: string }[] = [
  { label: "All" },
  { kind: "payment", label: "Payments" },
  { kind: "refund", label: "Refunds" },
];

const STATUS_LABELS: Record<TransactionDto["status"], string> = {
  pending: "Awaiting payment",
  success: "Paid",
  failed: "Failed",
  expired: "Expired",
  refunded: "Paid, later refunded",
  approved: "Waiting for your bank details",
  completed: "Refunded",
};

const METHOD_LABELS = { cod: "Cash on delivery", banking: "Bank transfer" } as const;

// Reads the query string, so it streams in behind <Suspense>.
async function Transactions({ searchParams }: { searchParams: PageProps<"/account/transactions">["searchParams"] }) {
  const query = await searchParams;
  const kind = query.kind === "payment" || query.kind === "refund" ? query.kind : undefined;
  const page = Math.max(1, Math.trunc(Number(query.page)) || 1);
  const { transactions, meta } = await getTransactions(page, kind);

  return (
    <>
      <nav aria-label="Filter" className="mb-5 flex gap-2">
        {FILTERS.map((filter) => (
          <Link
            key={filter.label}
            href={filter.kind ? `${PATH}?kind=${filter.kind}` : PATH}
            aria-current={filter.kind === kind ? "page" : undefined}
            className={cn(
              "rounded-[3px] border px-3 py-1.5 text-xs",
              filter.kind === kind ? "border-foreground bg-foreground text-white" : "border-line bg-surface",
            )}
          >
            {filter.label}
          </Link>
        ))}
      </nav>

      {transactions.length === 0 ? (
        <p className="text-sm text-muted">Nothing here yet.</p>
      ) : (
        <ul className="divide-y divide-line rounded-sm border border-line bg-surface px-5">
          {transactions.map((transaction) => (
            <li key={`${transaction.kind}-${transaction.id}`} className="flex flex-wrap items-center gap-3 py-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {transaction.kind === "refund" ? "Refund" : "Payment"} ·{" "}
                  <Link href={`/account/orders/${transaction.orderCode}`} className="underline underline-offset-4">
                    {transaction.orderCode}
                  </Link>
                </p>
                <p className="mt-1 text-xs text-muted">
                  {formatDate(transaction.at)} · {STATUS_LABELS[transaction.status]}
                  {transaction.method && ` · ${METHOD_LABELS[transaction.method]}`}
                </p>
              </div>
              <span className="font-semibold">
                {transaction.kind === "refund" && "+"}
                {formatPrice(transaction.amount)}
              </span>
            </li>
          ))}
        </ul>
      )}

      <Pagination page={page} totalPages={meta?.totalPages ?? 1} basePath={PATH} params={{ kind }} />
    </>
  );
}

export default function TransactionsPage({ searchParams }: PageProps<"/account/transactions">) {
  return (
    <AccountSection title="Transactions" description="Your payments and refunds, newest first.">
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Transactions searchParams={searchParams} />
      </Suspense>
    </AccountSection>
  );
}
