import type { ComplaintStatusDto, ComplaintTypeDto } from "@/lib/api/dto";

export const COMPLAINT_TYPE_LABELS: Record<ComplaintTypeDto, string> = {
  order: "Đơn hàng",
  product: "Sản phẩm",
  payment: "Thanh toán",
  service: "Dịch vụ",
  other: "Khác",
};

export const COMPLAINT_STATUS_LABELS: Record<ComplaintStatusDto, string> = {
  new: "Đã gửi",
  in_progress: "Đang xử lý",
  resolved: "Đã giải quyết",
  rejected: "Đã đóng",
};
