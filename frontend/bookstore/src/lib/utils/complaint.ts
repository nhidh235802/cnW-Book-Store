import type { ComplaintStatusDto, ComplaintTypeDto } from "@/lib/api/dto";

export const COMPLAINT_TYPE_LABELS: Record<ComplaintTypeDto, string> = {
  order: "An order",
  product: "A book",
  payment: "A payment",
  service: "Our service",
  other: "Something else",
};

export const COMPLAINT_STATUS_LABELS: Record<ComplaintStatusDto, string> = {
  new: "Sent",
  in_progress: "In progress",
  resolved: "Resolved",
  rejected: "Closed",
};
