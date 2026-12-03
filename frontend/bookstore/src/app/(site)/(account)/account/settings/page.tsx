import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountSection } from "@/components/features/account/account-section";
import { PasswordForm, ProfileForm } from "@/components/features/account/settings-forms";
import { getCurrentUser } from "@/lib/api/account";

export const metadata: Metadata = { title: "Settings" };

// Reads the session, so it streams in behind <Suspense> and the heading shows at once.
// The password form needs no data but waits too, so it does not jump down when the profile arrives.
async function SettingsForms() {
  const user = await getCurrentUser();

  return (
    <div className="space-y-6">
      <ProfileForm user={user} />
      <PasswordForm />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <AccountSection title="Settings" description="Manage your profile and password.">
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <SettingsForms />
      </Suspense>
    </AccountSection>
  );
}
