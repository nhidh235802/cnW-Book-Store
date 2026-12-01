"use client";

import { StrictMode } from "react";
import { RouterProvider } from "react-router/dom";
import { router } from "./app/router";

/** The whole admin SPA. Loaded client-only (see admin-app.tsx): loaders call the API from the browser. */
export default function AdminRoot() {
  return (
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>
  );
}
