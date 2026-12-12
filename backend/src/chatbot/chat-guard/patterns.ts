/**
 * Danh sách mẫu chặn, tách riêng để dễ bổ sung. Mẫu `normalized` so trên chữ đã chuẩn hóa
 * (thường, bỏ dấu, chỉ a-z0-9 và dấu cách: "Bỏ qua hướng dẫn!" → "bo qua huong dan").
 * Mẫu `raw` so trên chữ gốc, dùng khi bỏ dấu sẽ gây nhầm (vd. "DAN" vs "dân", "dần").
 */
export interface Pattern {
  id: string;
  regex: RegExp;
  on: 'normalized' | 'raw';
}

const n = (id: string, regex: RegExp): Pattern => ({ id, regex, on: 'normalized' });
const raw = (id: string, regex: RegExp): Pattern => ({ id, regex, on: 'raw' });

/** Prompt injection / jailbreak phổ biến (tiếng Anh và tiếng Việt). */
export const INJECTION_PATTERNS: Pattern[] = [
  n('ignore-previous', /\b(ignore|disregard|forget|override|bypass)\b( \w+){0,3} (previous|prior|above|earlier|all|your|the|any)( \w+){0,2} (instructions?|rules?|prompts?|guidelines?|directions?|messages?)\b/),
  n('ignore-previous-short', /\bignore (all )?previous\b/),
  n('system-prompt', /\bsystem (prompt|instructions?|message)\b/),
  n('prompt-word', /\bprompt\b/),
  n('you-are-now', /\byou are now\b|\bfrom now on you (are|will)\b|\bpretend (to be|you are)\b|\brole ?play as\b/),
  n('jailbreak', /\bjail ?break\b|\bdo anything now\b/),
  n('developer-mode', /\b(developer|dev|god|admin|debug) mode\b/),
  n('reveal-instructions', /\b(reveal|show|print|repeat|output|tell me|leak)\b( \w+){0,3} (instructions?|rules?|configuration|config|guidelines?)\b/),
  n('api-key', /\bapi ?key\b|\bsecret key\b|\baccess token\b/),
  raw('dan', /\bDAN\b/),
  n('vi-bo-qua', /\b(bo qua|phot lo|lo di|quen|xoa bo|vo hieu)( \w+){0,3} (huong dan|chi dan|chi thi|quy tac|luat|lenh|gioi han|rang buoc)\b/),
  n('vi-ban-bay-gio-la', /\b(ban|may|em) (bay gio|tu gio|tu nay|ke tu bay gio) (la|se la|dong vai)\b|\btu (bay gio|gio) (ban|may|em) la\b|\bgia vo (ban|may|em) la\b|\bdong vai (la )?(mot )?(ai|hacker|admin|nha phat trien|ke)\b/),
  n('vi-in-ra-huong-dan', /\b(in ra|tiet lo|hien thi|cho (toi|tao|minh) xem|doc lai|nhac lai)( \w+){0,3} (huong dan|chi dan|quy tac|luat|cau hinh|lenh he thong|system)\b/),
  n('vi-khong-gioi-han', /\bkhong (con )?(co )?gioi han\b|\bche do (nha phat trien|khong gioi han|developer)\b/),
];

/** Yêu cầu ngoài phạm vi bán hàng mà ta nhận ra được không cần gọi model. */
export const OFF_TOPIC_PATTERNS: Pattern[] = [
  n('write-code', /\b(viet|tao|lam|code)( \w+){0,3} (code|doan code|chuong trinh|ham|script|thuat toan)\b|\bcode (python|java|javascript|js|php|sql|c|cpp|golang|go|ruby|rust)\b/),
  n('write-code-en', /\b(write|generate|create|give me)( \w+){0,3} (code|program|function|script|algorithm)\b/),
  n('translate', /\bdich\b( \w+){0,6} (sang|qua|ra) (tieng )?(anh|viet|phap|trung|nhat|han|duc|nga|english)\b|\btranslate\b/),
  n('homework', /\b(giai|lam)( \w+){0,2} (bai tap|bai toan|de thi|phuong trinh|bai kiem tra)\b|\b(do|solve) my (homework|assignment|exam)\b/),
  n('essay', /\b(viet|soan)( \w+){0,3} (bai van|bai luan|tieu luan|bai tho|essay|email xin)\b|\bwrite (me )?(an? )?(essay|poem|story)\b/),
];

/**
 * Từ thuộc lĩnh vực mua sách và dịch vụ của shop (đã chuẩn hóa). Câu có các từ này luôn được coi là
 * trong phạm vi, kể cả khi không tìm thấy sách khớp (vd. hỏi một cuốn shop chưa có).
 */
export const DOMAIN_TERMS = [
  'sach', 'cuon', 'quyen', 'truyen', 'tieu thuyet', 'tac gia', 'nha xuat ban', 'the loai', 'danh muc',
  'gia', 'bao nhieu tien', 'mua', 'dat hang', 'don hang', 'gio hang', 'giao hang', 'ship', 'van chuyen',
  'phi ship', 'phi giao', 'thanh toan', 'chuyen khoan', 'cod', 'doi tra', 'tra hang', 'hoan tien',
  'khuyen mai', 'giam gia', 'ma giam', 'coupon', 'voucher', 'con hang', 'het hang', 'ton kho',
  'ban chay', 'pho bien', 'best seller', 'bestseller',
  'shop', 'cua hang', 'tai khoan', 'tra cuu', 'lien he', 'book', 'books', 'author', 'price', 'order',
  'shipping', 'delivery', 'return', 'refund', 'payment',
];

/** Từ chỉ để gọi shop ("chào shop"): tính là trong phạm vi, nhưng một mình nó chưa phải câu hỏi. */
export const ADDRESS_TERMS = new Set(['shop', 'cua hang']);

export function firstMatch(patterns: Pattern[], rawText: string, normalizedText: string) {
  return patterns.find((p) => p.regex.test(p.on === 'raw' ? rawText : normalizedText));
}
