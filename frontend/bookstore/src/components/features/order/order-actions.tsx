"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/common/button";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { errorMessage } from "@/lib/api/client";
import { completeOrder } from "@/lib/api/me";
import { formatDate } from "@/lib/utils/format-date";
import { ReturnRequestForm } from "./return-request-form";

interface OrderActionsProps {
  orderId: string;
  orderNumber: string;
  canComplete: boolean;
  canRequestReturn: boolean;
  returnDeadline: string | null;
}

/** What a member can do with a delivered order: confirm it, or ask to return it. */
export function OrderActions({ orderId, orderNumber, canComplete, canRequestReturn, returnDeadline }: OrderActionsProps) {
  const router = useRouter();
  const [returning, setReturning] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const [refreshing, startRefresh] = useTransition();
  const busy = sending || refreshing;

  async function confirmReceived() {
    setConfirming(false);
    setSending(true);
    setError(undefined);
    try {
      await completeOrder(orderNumber);
    } catch (cause) {
      setError(errorMessage(cause));
    }
    startRefresh(() => router.refresh());
    setSending(false);
  }

  return (
    <div className="rounded-sm border border-line bg-surface p-5">
      <p className="eyebrow mb-2">Đơn hàng của bạn</p>
      <p className="text-sm text-muted">
        {canRequestReturn && returnDeadline
          ? `Bạn có thể gửi yêu cầu trả đơn hàng này đến hết ngày ${formatDate(returnDeadline)}.`
          : "Hãy cho chúng tôi biết khi bạn đã hài lòng với đơn hàng."}
      </p>

      {returning ? (
        <ReturnRequestForm orderId={orderId} onCancel={() => setReturning(false)} />
      ) : (
        <div className="mt-4 flex flex-wrap gap-3">
          {canComplete && (
            <Button size="sm" disabled={busy} onClick={() => setConfirming(true)}>
              Xác nhận đã nhận hàng
            </Button>
          )}
          {canRequestReturn && (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setReturning(true)}>
              Yêu cầu trả hàng
            </Button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-xs text-[#9a3a2a]">
          {error}
        </p>
      )}

      <ConfirmDialog
        open={confirming}
        title="Xác nhận bạn đã nhận được hàng?"
        confirmLabel="Có, tôi đã nhận hàng"
        busy={busy}
        onConfirm={confirmReceived}
        onClose={() => setConfirming(false)}
      >
        Đơn hàng sẽ được hoàn tất và bạn sẽ không thể yêu cầu trả hàng nữa.
      </ConfirmDialog>
    </div>
  );
}
