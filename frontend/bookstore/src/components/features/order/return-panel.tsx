import type { MemberReturnDto } from "@/lib/api/dto";
import { formatDate } from "@/lib/utils/format-date";
import { formatPrice } from "@/lib/utils/format-price";
import type { BankAccount } from "@/types/order";
import { RefundForm } from "./refund-form";

const TITLES: Record<MemberReturnDto["status"], string> = {
  requested: "Đang xem xét yêu cầu trả hàng",
  approved: "Yêu cầu trả hàng đã được chấp thuận",
  completed: "Đã hoàn tiền cho bạn",
  rejected: "Yêu cầu trả hàng đã bị từ chối",
};

/** Where a return request stands, and the refund form once it has been approved. */
export function ReturnPanel({ request, bankAccounts }: { request: MemberReturnDto; bankAccounts: BankAccount[] }) {
  const amount = request.refundAmount === null ? undefined : formatPrice(request.refundAmount);

  return (
    <div className="rounded-sm border border-line bg-surface p-5">
      <p className="eyebrow mb-2">Yêu cầu trả hàng</p>
      <h2 className="font-serif text-lg">{TITLES[request.status]}</h2>
      <p className="mt-1 text-xs text-muted">Đã gửi {formatDate(request.createdAt)}</p>
      <p className="mt-3 text-sm whitespace-pre-line">{request.reason}</p>

      {request.imageUrls.length > 0 && (
        <ul aria-label="Ảnh bạn đã gửi" className="mt-3 flex flex-wrap gap-2">
          {request.imageUrls.map((url, index) => (
            <li key={url}>
              <a href={url} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
                <img src={url} alt={`Ảnh ${index + 1}`} className="size-16 rounded-[3px] border border-line object-cover" />
              </a>
            </li>
          ))}
        </ul>
      )}

      {request.adminNote && (
        <p className="mt-3 text-sm">
          <span className="text-muted">Phản hồi từ cửa hàng:</span> {request.adminNote}
        </p>
      )}

      {request.status === "approved" && amount && (
        <>
          <p className="mt-4 border-t border-line pt-4 text-sm">
            Cho chúng tôi biết nơi nhận khoản hoàn tiền <span className="font-semibold">{amount}</span> (không hoàn
            lại phí giao hàng).
          </p>
          <RefundForm returnId={request.id} accounts={bankAccounts} />
        </>
      )}

      {request.status === "completed" && amount && (
        <p role="status" className="mt-4 border-t border-line pt-4 text-sm">
          Đã hoàn {amount} vào tài khoản {request.bankName} số {request.bankAccountNumber} ({request.bankAccountName})
          {request.refundTransferredAt && ` vào ngày ${formatDate(request.refundTransferredAt)}`}. Đây là giao dịch mô
          phỏng.
        </p>
      )}
    </div>
  );
}
