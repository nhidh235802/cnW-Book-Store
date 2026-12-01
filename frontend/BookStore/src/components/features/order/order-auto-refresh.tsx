"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { usePolling } from "@/lib/hooks/use-polling";
import { ORDER_REFRESH_MS } from "@/lib/utils/order-status";

/** Re-renders a server page in place while one of its orders can still change status. */
export function OrderAutoRefresh({ active }: { active: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  usePolling(
    () => {
      // A transition keeps the current content on screen while the new one loads.
      if (!pending) startTransition(() => router.refresh());
    },
    ORDER_REFRESH_MS,
    active,
  );

  return null;
}
