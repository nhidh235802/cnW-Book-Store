// Account pages read the session cookie at request time; this is their Suspense fallback.
export default function AccountLoading() {
  return <p className="text-sm text-muted">Loading your account…</p>;
}
