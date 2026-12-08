import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ButtonLink } from "@/components/common/button";
import { AccountSection } from "@/components/features/account/account-section";
import { Pagination } from "@/components/features/book/pagination";
import { ComplaintStatusBadge } from "@/components/features/complaint/complaint-status-badge";
import { getComplaints } from "@/lib/api/account";
import type { ComplaintTypeDto } from "@/lib/api/dto";
import { formatDate } from "@/lib/utils/format-date";

export const metadata: Metadata = { title: "Khiếu nại" };

const COMPLAINT_TYPE_LABELS: Record<ComplaintTypeDto, string> = {
  order: "Đơn hàng",
  product: "Sản phẩm",
  payment: "Thanh toán",
  service: "Dịch vụ",
  other: "Khác",
};

const PATH = "/account/complaints";

// Reads the query string, so it streams in behind <Suspense>.
async function Complaints({ searchParams }: { searchParams: PageProps<"/account/complaints">["searchParams"] }) {
  const page = Math.max(1, Math.trunc(Number((await searchParams).page)) || 1);
  const { complaints, meta } = await getComplaints(page);

  return (
    <>
      {complaints.length === 0 ? (
        <p className="text-sm text-muted">Bạn chưa gửi khiếu nại nào.</p>
      ) : (
        <ul className="divide-y divide-line rounded-sm border border-line bg-surface px-5">
          {complaints.map((complaint) => (
            <li key={complaint.id}>
              <Link href={`${PATH}/${complaint.id}`} className="flex flex-wrap items-center gap-3 py-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{complaint.subject}</p>
                  <p className="mt-1 text-xs text-muted">
                    {complaint.code} · {COMPLAINT_TYPE_LABELS[complaint.type]}
                    {complaint.orderCode && ` · ${complaint.orderCode}`} · {formatDate(complaint.createdAt)}
                  </p>
                </div>
                <ComplaintStatusBadge status={complaint.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Pagination page={page} totalPages={meta?.totalPages ?? 1} basePath={PATH} params={{}} />
    </>
  );
}

export default function ComplaintsPage({ searchParams }: PageProps<"/account/complaints">) {
  return (
    <AccountSection
      title="Khiếu nại"
      description="Hãy cho chúng tôi biết nếu có vấn đề xảy ra. Phản hồi sẽ hiển thị tại đây và được gửi qua email."
      action={
        <ButtonLink href={`${PATH}/new`} size="sm">
          Gửi khiếu nại
        </ButtonLink>
      }
    >
      <Suspense fallback={<p className="text-sm text-muted">Đang tải…</p>}>
        <Complaints searchParams={searchParams} />
      </Suspense>
    </AccountSection>
  );
}
