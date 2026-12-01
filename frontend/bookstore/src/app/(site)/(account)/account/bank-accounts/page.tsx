import type { Metadata } from "next";
import { AccountSection } from "@/components/features/account/account-section";
import { BankAccounts } from "@/components/features/account/bank-accounts";
import { getBankAccounts } from "@/lib/api/account";

export const metadata: Metadata = { title: "Bank accounts" };

export default async function BankAccountsPage() {
  const accounts = await getBankAccounts();

  return (
    <AccountSection title="Bank accounts" description="Where we send your refunds.">
      <BankAccounts accounts={accounts} />
    </AccountSection>
  );
}
