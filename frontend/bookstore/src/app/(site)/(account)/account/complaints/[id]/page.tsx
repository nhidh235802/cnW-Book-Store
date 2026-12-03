import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/components/common/icon";
import { ComplaintStatusBadge } from "@/components/features/complaint/complaint-status-badge";
import { getComplaint } from "@/lib/api/account";
import { COMPLAINT_TYPE_LABELS } from "@/lib/utils/complaint";
import { formatDate } from "@/lib/utils/format-date";

export const metadata: Metadata = { title: "Complaint" };

// Reads URL params, so it streams in behind <Suspense>.
async function Complaint({ params }: { params: PageProps<"/account/complaints/[id]">["params"] }) {
  const complaint = await getComplaint((await params).id);
  if (!complaint) notFound();
  const closed = complaint.status === "resolved" || complaint.status === "rejected";

  return (
    <section>
      <Link href="/account/complaints" className="inline-flex items-center gap-1 text-xs text-muted hover:text-foreground">
        <Icon name="chevron-left" size={12} /> All complaints
      </Link>
      <div className="mt-4 mb-1 flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-3xl break-words">{complaint.subject}</h1>
        <ComplaintStatusBadge status={complaint.status} />
      </div>
      <p className="mb-8 text-sm text-muted">
        {complaint.code} · {COMPLAINT_TYPE_LABELS[complaint.type]} · Sent {formatDate(complaint.createdAt)}
        {complaint.orderCode && (
          <>
            {" · "}
            <Link href={`/account/orders/${complaint.orderCode}`} className="underline underline-offset-4">
              {complaint.orderCode}
            </Link>
          </>
        )}
      </p>

      <div className="space-y-6">
        <div className="rounded-sm border border-line bg-surface p-5">
          <p className="eyebrow mb-3">What you told us</p>
          <p className="text-sm break-words whitespace-pre-line">{complaint.content}</p>
          {complaint.imageUrls.length > 0 && (
            <ul aria-label="Photos you sent" className="mt-3 flex flex-wrap gap-2">
              {complaint.imageUrls.map((url, index) => (
                <li key={url}>
                  <a href={url} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
                    <img src={url} alt={`Photo ${index + 1}`} className="size-16 rounded-[3px] border border-line object-cover" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-sm border border-line bg-surface p-5">
          <p className="eyebrow mb-3">Our reply</p>
          {closed && complaint.resolutionNote ? (
            <>
              <p className="text-sm break-words whitespace-pre-line">{complaint.resolutionNote}</p>
              {complaint.resolvedAt && <p className="mt-2 text-xs text-muted">{formatDate(complaint.resolvedAt)}</p>}
            </>
          ) : (
            <p className="text-sm text-muted">
              {complaint.status === "in_progress"
                ? "We are looking into it. Our reply will appear here."
                : "No reply yet. We will email you when there is one."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

export default function ComplaintPage({ params }: PageProps<"/account/complaints/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <Complaint params={params} />
    </Suspense>
  );
}
