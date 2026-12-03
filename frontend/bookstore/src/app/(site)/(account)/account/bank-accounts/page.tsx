import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountSection } from "@/components/features/account/account-section";
import { BankAccounts } from "@/components/features/account/bank-accounts";
import { getBankAccounts } from "@/lib/api/account";

export const metadata: Metadata = { title: "Bank accounts" };

// Reads the session, so it streams in behind <Suspense> and the heading shows at once.
async function SavedBankAccounts() {
  return <BankAccounts accounts={await getBankAccounts()} />;
}

export default function BankAccountsPage() {
  return (
    <AccountSection title="Bank accounts" description="Where we send your refunds.">
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <SavedBankAccounts />
      </Suspense>
    </AccountSection>
  );
}
