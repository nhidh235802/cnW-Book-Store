/** Ngày (YYYY-MM-DD) theo một múi giờ. */
export function dayIn(timeZone: string, now: number) {
  // en-CA định dạng sẵn YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * Quota theo ngày của Gemini API reset lúc 0h giờ Pacific (America/Los_Angeles), theo tài liệu
 * rate limits của Google tại thời điểm viết. CẦN KIỂM TRA LẠI trên trang Rate limits nếu Google đổi.
 */
export const pacificDay = (now: number) => dayIn('America/Los_Angeles', now);

/** Thống kê và giới hạn theo ngày của khách tính theo giờ Việt Nam. */
export const vietnamDay = (now: number) => dayIn('Asia/Ho_Chi_Minh', now);

/** Số thứ tự phút (cửa sổ cố định 60 giây). */
export const minuteWindow = (now: number) => Math.floor(now / 60_000);

export const DAY_TTL_SECONDS = 26 * 3600;
export const MINUTE_TTL_SECONDS = 120;
