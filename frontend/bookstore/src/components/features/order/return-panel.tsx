import type { MemberReturnDto } from "@/lib/api/dto";
import { formatDate } from "@/lib/utils/format-date";
import { formatPrice } from "@/lib/utils/format-price";
import type { BankAccount } from "@/types/order";
import { RefundForm } from "./refund-form";

const TITLES: Record<MemberReturnDto["status"], string> = {
  requested: "We are reviewing your return",
  approved: "Your return was approved",
  completed: "Your refund was sent",
  rejected: "Your return was turned down",
};

/** Where a return request stands, and the refund form once it has been approved. */
export function ReturnPanel({ request, bankAccounts }: { request: MemberReturnDto; bankAccounts: BankAccount[] }) {
  const amount = request.refundAmount === null ? undefined : formatPrice(request.refundAmount);

  return (
    <div className="rounded-sm border border-line bg-surface p-5">
      <p className="eyebrow mb-2">Return request</p>
      <h2 className="font-serif text-lg">{TITLES[request.status]}</h2>
      <p className="mt-1 text-xs text-muted">Sent {formatDate(request.createdAt)}</p>
      <p className="mt-3 text-sm whitespace-pre-line">{request.reason}</p>

      {request.imageUrls.length > 0 && (
        <ul aria-label="Photos you sent" className="mt-3 flex flex-wrap gap-2">
          {request.imageUrls.map((url, index) => (
            <li key={url}>
              <a href={url} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
                <img src={url} alt={`Photo ${index + 1}`} className="size-16 rounded-[3px] border border-line object-cover" />
              </a>
            </li>
          ))}
        </ul>
      )}

      {request.adminNote && (
        <p className="mt-3 text-sm">
          <span className="text-muted">From the shop:</span> {request.adminNote}
        </p>
      )}

      {request.status === "approved" && amount && (
        <>
          <p className="mt-4 border-t border-line pt-4 text-sm">
            Tell us where to send your refund of <span className="font-semibold">{amount}</span> (shipping is not
            refunded).
          </p>
          <RefundForm returnId={request.id} accounts={bankAccounts} />
        </>
      )}

      {request.status === "completed" && amount && (
        <p role="status" className="mt-4 border-t border-line pt-4 text-sm">
          {amount} was refunded to {request.bankName}, account {request.bankAccountNumber} ({request.bankAccountName})
          {request.refundTransferredAt && ` on ${formatDate(request.refundTransferredAt)}`}. This is a simulated
          transfer.
        </p>
      )}
    </div>
  );
}
