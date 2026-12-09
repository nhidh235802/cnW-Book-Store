import type { ContactMessageDto } from "@/lib/api/dto";
import { cn } from "@/lib/utils/cn";

const STATUSES: Record<ContactMessageDto["status"], { label: string; style: string }> = {
  new: { label: "Sent", style: "bg-accent-soft text-accent-ink" },
  in_progress: { label: "In progress", style: "bg-surface text-ink-soft" },
  replied: { label: "Replied", style: "bg-surface text-primary" },
  closed: { label: "Closed", style: "bg-cream text-muted" },
};

export function MessageStatusBadge({ status }: { status: ContactMessageDto["status"] }) {
  return (
    <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-medium", STATUSES[status].style)}>
      {STATUSES[status].label}
    </span>
  );
}
