"use client";

import { useEffect, useEffectEvent } from "react";

/**
 * Runs `refresh` every `intervalMs` while the tab is visible, and right away when the user comes
 * back to it. With `active: false` only coming back to the tab refreshes.
 */
export function usePolling(refresh: () => void, intervalMs: number, active = true) {
  const onTick = useEffectEvent(refresh);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") onTick();
    };
    document.addEventListener("visibilitychange", onVisible);
    const timer = active ? setInterval(onVisible, intervalMs) : undefined;
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(timer);
    };
  }, [intervalMs, active]);
}
