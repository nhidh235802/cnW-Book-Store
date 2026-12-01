"use client";

import dynamic from "next/dynamic";
import { AppLoading } from "./app/app-loading";

// React Router needs `window` and the session lives in browser memory, so skip server rendering.
const AdminRoot = dynamic(() => import("./admin-root"), { ssr: false, loading: () => <AppLoading /> });

export function AdminApp() {
  return <AdminRoot />;
}
