"use client";

import Link from "next/link";
import { useSignedIn } from "@/lib/hooks/use-signed-in";
import { cn } from "@/lib/utils/cn";

/** "Sign In", for visitors who are not signed in yet. */
export function SignInLink({ className, onClick }: { className?: string; onClick?: () => void }) {
  const signedIn = useSignedIn();
  if (signedIn) return null;

  return (
    <Link
      href="/login"
      onClick={onClick}
      // Keeps its space but stays hidden until the session is known, so members never see it flash.
      className={cn(className, signedIn === undefined && "invisible")}
    >
      Đăng nhập
    </Link>
  );
}
