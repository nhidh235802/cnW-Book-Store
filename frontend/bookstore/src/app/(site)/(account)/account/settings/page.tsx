import type { Metadata } from "next";
import { AccountSection } from "@/components/features/account/account-section";
import { PasswordForm, ProfileForm } from "@/components/features/account/settings-forms";
import { getCurrentUser } from "@/lib/api/account";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await getCurrentUser();

  return (
    <AccountSection title="Settings" description="Manage your profile and password.">
      <div className="space-y-6">
        <ProfileForm user={user} />
        <PasswordForm />
      </div>
    </AccountSection>
  );
}
