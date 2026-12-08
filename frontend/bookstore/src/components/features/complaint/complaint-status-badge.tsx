import type { ComplaintStatusDto } from "@/lib/api/dto";
import { cn } from "@/lib/utils/cn";

const statusStyles: Record<ComplaintStatusDto, string> = {
  new: "bg-accent-soft text-[#7a5a1f]",
  in_progress: "bg-[#e3ecf3] text-[#24506f]",
  resolved: "bg-[#e3efe4] text-[#2f6a3a]",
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
