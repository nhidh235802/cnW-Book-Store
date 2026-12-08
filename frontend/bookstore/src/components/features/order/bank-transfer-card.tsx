"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/common/button";
import { retryPayment, simulatePayment } from "@/lib/api/checkout";
import { errorMessage } from "@/lib/api/client";
import { formatPrice } from "@/lib/utils/format-price";
import type { BankTransfer } from "@/types/order";

/**
 * QR code and countdown for an order waiting for its bank transfer.
 * `token` is the guest tracking token from the confirmation link.
 */
export function BankTransferCard({ transfer, token }: { transfer: BankTransfer; token?: string }) {
  const router = useRouter();
  // Set in the browser only: the current time must not be part of the server render.
  const [now, setNow] = useState<number>();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const [refreshing, startRefresh] = useTransition();
  const busy = sending || refreshing;

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  /** Sends a payment action, then re-renders the server page with the order as it now is. */
  async function run(action: () => Promise<unknown>) {
    setSending(true);
    setError(undefined);
    try {
      await action();
    } catch (cause) {
      setError(errorMessage(cause));
    }
    // Also after an error: the order may have expired or been paid meanwhile.
    startRefresh(() => router.refresh());
    setSending(false);
  }

  const left = transfer.expiresAt && now ? Math.floor((new Date(transfer.expiresAt).getTime() - now) / 1000) : undefined;
  const expired = !transfer.qrCodeUrl || (left !== undefined && left <= 0);

  if (expired) {
    return (
      <p className="rounded-[3px] bg-cream px-4 py-3 text-sm text-muted">
        Thời hạn thanh toán đơn hàng này đã kết thúc. Nếu bạn đã thanh toán, vui lòng liên hệ với chúng tôi và cung cấp mã tham chiếu{" "}
        <span className="font-medium text-foreground">{transfer.reference}</span>.
      </p>
    );
  }

  const failed = transfer.status === "failed";

  return (
    <div className="rounded-sm border border-line bg-surface p-5 text-center">
      <p className="eyebrow">Thanh toán bằng chuyển khoản ngân hàng</p>
      {failed ? (
        <p role="alert" className="mt-4 text-sm text-[#9a3a2a]">
          Thanh toán không thành công. Bạn có thể thử lại bằng cùng mã QR trước khi hết thời gian.
        </p>
      ) : (
        <Image
          src={transfer.qrCodeUrl ?? ""}
          alt="Mã QR chuyển khoản ngân hàng"
          width={240}
          height={240}
          unoptimized
          className="mx-auto mt-4 h-60 w-60 object-contain"
        />
      )}
      <p className="mt-4 text-lg font-semibold">{formatPrice(transfer.amount)}</p>
      <p className="mt-1 text-sm text-muted">
        Mã tham chiếu <span className="font-medium text-foreground">{transfer.reference}</span>
      </p>
      {left !== undefined && (
        <p className="mt-2 text-sm tabular-nums">
          Thanh toán trong vòng {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
        </p>
      )}
      {failed && (
        <Button size="sm" className="mt-4" disabled={busy} onClick={() => run(() => retryPayment(transfer.orderNumber, token))}>
          Thử lại
        </Button>
      )}
      {!failed && transfer.simulator && (
        <div className="mt-4 border-t border-line pt-4">
          <p className="text-xs text-muted">Chế độ thử nghiệm: không có giao dịch tiền thật.</p>
          <div className="mt-3 flex flex-wrap justify-center gap-3">
            <Button size="sm" disabled={busy} onClick={() => run(() => simulatePayment(transfer.orderNumber, "success", token))}>
              Thanh toán
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => run(() => simulatePayment(transfer.orderNumber, "fail", token))}
            >
              Mô phỏng thanh toán thất bại
            </Button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-xs text-[#9a3a2a]">
          {error}
        </p>
      )}
    </div>
  );
}
