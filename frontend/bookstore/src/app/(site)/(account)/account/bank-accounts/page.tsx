import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountSection } from "@/components/features/account/account-section";
import { BankAccounts } from "@/components/features/account/bank-accounts";
import { getBankAccounts } from "@/lib/api/account";

export const metadata: Metadata = { title: "Tài khoản ngân hàng" };

// Reads the session, so it streams in behind <Suspense> and the heading shows at once.
async function SavedBankAccounts() {
  return <BankAccounts accounts={await getBankAccounts()} />;
}

export default function BankAccountsPage() {
  return (
    <AccountSection title="Tài khoản ngân hàng" description="Tài khoản nhận tiền hoàn của bạn.">
      <Suspense fallback={<p className="text-sm text-muted">Đang tải…</p>}>
        <SavedBankAccounts />
      </Suspense>
    </AccountSection>
  );
}
