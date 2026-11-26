import { Icon } from "@/components/common/icon";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/format-date";
import type { OrderTimelineStep } from "@/types/order";

/** Shipment progress from the API timeline (order_placed → … → delivered). */
export function OrderTimeline({ steps, className }: { steps: OrderTimelineStep[]; className?: string }) {
  if (steps.length === 0) return null;

  return (
    <ol className={cn("space-y-5", className)}>
      {steps.map((step, i) => (
        <li key={step.step} className="relative flex gap-4">
          {i < steps.length - 1 && (
            <span
              aria-hidden="true"
              className={cn(
                "absolute top-8 left-4 h-[calc(100%-0.75rem)] w-px",
                step.state === "done" ? "bg-foreground" : "bg-line",
              )}
            />
          )}
          <span
            className={cn(
              "relative flex size-8 shrink-0 items-center justify-center rounded-full border",
              step.state === "done" && "border-foreground bg-foreground text-white",
              step.state === "active" && "border-foreground bg-surface text-foreground",
              step.state === "pending" && "border-line bg-surface text-muted",
            )}
          >
            <Icon name={step.state === "done" ? "check" : step.step === "delivered" ? "package" : "truck"} size={14} />
          </span>
          <div className={cn("pt-1", step.state === "pending" && "text-muted")}>
            <p className="text-sm font-medium">{step.title}</p>
            {step.description && <p className="text-xs text-muted">{step.description}</p>}
            {step.at && <p className="mt-0.5 text-[11px] text-muted">{formatDate(step.at)}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
