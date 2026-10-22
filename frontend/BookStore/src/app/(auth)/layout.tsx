import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 items-center justify-center bg-cream px-4 py-16">
      <div className="w-full max-w-md rounded-sm border border-line bg-surface p-8 shadow-[0_20px_50px_rgba(40,28,10,0.08)] sm:p-10">
        {children}
      </div>
    </div>
  );
}
