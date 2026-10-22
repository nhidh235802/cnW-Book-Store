import type { Metadata } from "next";
import { Button } from "@/components/common/button";
import { Field } from "@/components/common/input";
import { AccountSection } from "@/components/features/account/account-section";
import { getCurrentUser } from "@/lib/api/account";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await getCurrentUser();

  return (
    <AccountSection title="Settings" description="Manage your profile and password.">
      <div className="space-y-6">
        <form className="space-y-4 rounded-sm border border-line bg-surface p-6">
          <h2 className="font-serif text-xl">Profile</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" name="fullName" defaultValue={user.fullName} />
            <Field label="Phone" name="phone" type="tel" defaultValue={user.phone} />
          </div>
          <Field label="Email" name="email" type="email" defaultValue={user.email} />
          <Button type="submit">Save changes</Button>
        </form>

        <form className="space-y-4 rounded-sm border border-line bg-surface p-6">
          <h2 className="font-serif text-xl">Password</h2>
          <Field label="Current password" name="currentPassword" type="password" autoComplete="current-password" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="New password" name="newPassword" type="password" autoComplete="new-password" />
            <Field label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password" />
          </div>
          <Button type="submit">Update password</Button>
        </form>
      </div>
    </AccountSection>
  );
}
