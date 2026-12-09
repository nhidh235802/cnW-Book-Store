import type { ComplaintStatusDto } from "@/lib/api/dto";
import { cn } from "@/lib/utils/cn";

const statusStyles: Record<ComplaintStatusDto, string> = {
  new: "bg-accent-soft text-accent-ink",
  in_progress: "bg-surface text-ink-soft",
  resolved: "bg-surface text-primary",
  rejected: "bg-[#f4e1dc] text-[#9a3a2a]",
};

const STATUS_LABELS: Record<ComplaintStatusDto, string> = {
  new: "Đã gửi",
  in_progress: "Đang xử lý",
  resolved: "Đã giải quyết",
  rejected: "Đã đóng",
};

export function ComplaintStatusBadge({ status }: { status: ComplaintStatusDto }) {
  return (
    <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-medium", statusStyles[status])}>
      {STATUS_LABELS[status]}
    </span>
  );
}
