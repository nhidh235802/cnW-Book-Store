import { AdminApp } from "@/admin/admin-app";

// One catch-all page: React Router (basename /admin) handles every path below it in the browser.
export default function AdminPage() {
  return <AdminApp />;
}
