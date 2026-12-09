"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/common/button";
import { Field } from "@/components/common/input";
import { Select } from "@/components/common/select";
import { errorMessage } from "@/lib/api/client";
import { submitRefund } from "@/lib/api/me";
import type { BankAccount } from "@/types/order";

/** Bank details for an approved refund, prefilled from the saved accounts (default first). */
export function RefundForm({ returnId, accounts }: { returnId: string; accounts: BankAccount[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState(accounts.find((account) => account.isDefault) ?? accounts[0]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const [refreshing, startRefresh] = useTransition();
  const busy = sending || refreshing;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? "").trim();
    const input = {
      bankName: text("bankName"),
      bankAccountNumber: text("bankAccountNumber").replace(/\s/g, ""),
      bankAccountName: text("bankAccountName"),
      saveAsDefault: data.get("saveAsDefault") === "on",
    };
    if (!/^[a-zA-Z0-9]{1,30}$/.test(input.bankAccountNumber)) {
      setError("Số tài khoản chỉ được chứa chữ cái và chữ số.");
      return;
    }
    setSending(true);
    setError(undefined);
    try {
      await submitRefund(returnId, input);
      startRefresh(() => router.refresh());
    } catch (cause) {
      setError(errorMessage(cause));
    }
    setSending(false);
  }

  return (
    <div className="mt-4 space-y-4">
      {accounts.length > 1 && (
        <Select
          aria-label="Tài khoản ngân hàng đã lưu"
          value={selected.id}
          onChange={(event) => setSelected(accounts.find((account) => account.id === event.target.value) ?? accounts[0])}
          options={accounts.map((account) => ({
            value: account.id,
            label: `${account.bankName} · ${account.accountNumber}`,
          }))}
        />
      )}
      {/* The key re-reads the defaults when another saved account is picked. */}
      <form key={selected?.id} onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ngân hàng" name="bankName" defaultValue={selected?.bankName} maxLength={100} required />
          <Field
            label="Số tài khoản"
            name="bankAccountNumber"
            defaultValue={selected?.accountNumber}
            inputMode="numeric"
            maxLength={30}
            required
          />
        </div>
        <Field
          label="Chủ tài khoản"
          name="bankAccountName"
          defaultValue={selected?.accountName}
          maxLength={100}
          required
        />
        <label className="flex items-center gap-2 text-xs text-muted">
          <input type="checkbox" name="saveAsDefault" className="accent-foreground" /> Đặt làm tài khoản mặc định
        </label>
        <p className="text-xs text-muted">Vui lòng kiểm tra thông tin vì bạn không thể thay đổi sau khi gửi.</p>
        {error && (
          <p role="alert" className="text-xs text-[#9a3a2a]">
            {error}
          </p>
        )}
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? "Đang gửi…" : "Gửi yêu cầu hoàn tiền"}
        </Button>
      </form>
    </div>
  );
}
