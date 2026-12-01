"use client";

import { useSyncExternalStore } from "react";
import { isSignedIn, onSessionChange } from "@/lib/auth/session";

const unknown = () => undefined;

/** Whether the visitor is signed in; undefined until the browser has read the session cookie. */
export function useSignedIn(): boolean | undefined {
  return useSyncExternalStore<boolean | undefined>(onSessionChange, isSignedIn, unknown);
}
