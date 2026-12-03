import type { ContactMessageDto } from "@/lib/api/dto";
import { cn } from "@/lib/utils/cn";

const STATUSES: Record<ContactMessageDto["status"], { label: string; style: string }> = {
  new: { label: "Sent", style: "bg-accent-soft text-[#7a5a1f]" },
  in_progress: { label: "In progress", style: "bg-[#e3ecf3] text-[#24506f]" },
  replied: { label: "Replied", style: "bg-[#e3efe4] text-[#2f6a3a]" },
  closed: { label: "Closed", style: "bg-cream text-muted" },
};

export function MessageStatusBadge({ status }: { status: ContactMessageDto["status"] }) {
  return (
    <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-medium", STATUSES[status].style)}>
      {STATUSES[status].label}
    </span>
  );
}
