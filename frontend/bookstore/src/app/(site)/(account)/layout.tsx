import type { ReactNode } from "react";
import { Suspense } from "react";
import { AccountNav, AccountNavLinks } from "@/components/features/account/account-nav";
import { AuthorAvatar } from "@/components/features/author/author-card";
import { getCurrentUser } from "@/lib/api/account";

// Reads the session, so it streams in behind its own boundary instead of blocking the layout.
async function AccountName() {
  const user = await getCurrentUser();
  return (
    <span className="flex items-center gap-3">
      {user.avatarUrl && <AuthorAvatar name={user.fullName} photoUrl={user.avatarUrl} className="size-10 text-sm" />}
      <span className="min-w-0 break-words">{user.fullName}</span>
    </span>
  );
}

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex-1 bg-cream">
      <div className="container-page grid gap-8 py-10 lg:grid-cols-[220px_1fr]">
        <aside className="min-w-0">
          <p className="eyebrow">Tài khoản của tôi</p>
          <div className="mt-1 mb-6 font-serif text-xl">
            <Suspense fallback={<span className="text-muted">…</span>}>
              <AccountName />
            </Suspense>
          </div>
          <nav aria-label="Tài khoản" className="flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible">
            <Suspense fallback={<AccountNavLinks />}>
              <AccountNav />
            </Suspense>
          </nav>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
