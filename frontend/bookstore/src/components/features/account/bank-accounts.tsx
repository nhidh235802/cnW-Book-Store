"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/common/button";
import { Icon } from "@/components/common/icon";
import { Field } from "@/components/common/input";
import { errorMessage } from "@/lib/api/client";
import { createBankAccount, deleteBankAccount, setDefaultBankAccount } from "@/lib/api/me";
import type { BankAccount } from "@/types/order";

/** Bank accounts that refunds can be paid to. */
export function BankAccounts({ accounts }: { accounts: BankAccount[] }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(undefined);
    try {
      await action();
      router.refresh();
      return true;
    } catch (err) {
      setError(errorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? "").trim();
    const input = {
      bankName: text("bankName"),
      accountNumber: text("accountNumber").replace(/\s/g, ""),
      accountName: text("accountName"),
      isDefault: data.get("isDefault") === "on",
    };
    if (!/^[a-zA-Z0-9]{1,30}$/.test(input.accountNumber)) {
      setError("Số tài khoản chỉ được chứa chữ cái và chữ số.");
      return;
    }
    if (await run(() => createBankAccount(input))) setAdding(false);
  }

  return (
    <>
      {adding ? (
        <form onSubmit={handleSubmit} className="mb-6 space-y-4 rounded-sm border border-line bg-surface p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Ngân hàng" name="bankName" maxLength={100} required />
            <Field label="Số tài khoản" name="accountNumber" inputMode="numeric" maxLength={30} required />
          </div>
          <Field label="Chủ tài khoản" name="accountName" maxLength={100} required />
          <label className="flex items-center gap-2 text-xs text-muted">
            <input type="checkbox" name="isDefault" className="accent-foreground" /> Đặt làm tài khoản mặc định
          </label>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? "Đang lưu…" : "Lưu tài khoản"}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setAdding(false)}>
              Hủy
            </Button>
          </div>
        </form>
      ) : (
        <Button size="sm" className="mb-6" onClick={() => setAdding(true)}>
          <Icon name="plus" size={12} /> Thêm tài khoản ngân hàng
        </Button>
      )}

      {error && <p className="mb-4 text-xs text-[#9a3a2a]">{error}</p>}
      {accounts.length === 0 && <p className="text-sm text-muted">Chưa có tài khoản ngân hàng nào.</p>}

      <ul className="grid gap-4 md:grid-cols-2">
        {accounts.map((account) => (
          <li key={account.id} className="flex flex-col rounded-sm border border-line bg-surface p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-serif text-lg">{account.bankName}</h2>
              {account.isDefault && (
                <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-medium whitespace-nowrap">Mặc định</span>
              )}
            </div>
            <p className="text-sm font-medium">{account.accountNumber}</p>
            <p className="text-sm text-muted">{account.accountName}</p>
            <div className="mt-5 flex gap-2">
              {!account.isDefault && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => run(() => setDefaultBankAccount(account.id))}
                >
                  Đặt làm mặc định
                </Button>
              )}
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => run(() => deleteBankAccount(account.id))}>
                Xóa
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
