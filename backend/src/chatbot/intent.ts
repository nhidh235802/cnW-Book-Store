import { normalize } from './chat-guard/text';

/**
 * Hiểu tin nhắn của khách bằng luật (không tốn quota): khách muốn bot LÀM gì, hay HỎI gì, và câu hỏi đó
 * ánh xạ được sang API catalog công khai nào. Không có API phù hợp thì bot báo không thể thực hiện.
 */

/** Từ hỏi đáp thông dụng (đã bỏ dấu), không giúp tìm sách. */
const STOPWORDS = new Set(
  (
    'ah ak oi ban minh toi tui em chi shop ad admin cho co khong ko la cua va voi ve the nao gi ' +
    'nhung mot cac nay do kia day roi nhe nha ha hay duoc dc can muon tim mua xem doc biet hoi giup ' +
    'sach cuon quyen bo goi de trong ngoai tren duoi nhieu it hon rat qua lam thi ma ' +
    'neu vay sao bao nhieu gia tien con het hang khac them nua vui long xin cam on chao hello hi ' +
    'book books of and to in for on with about what which any some recommend'
  ).split(/\s+/),
);
/** Từ dừng dùng để thay các cụm đã hiểu: vừa xóa cụm vừa ngắt cụm hai từ hai bên. */
const CUT = ' ban ';

const phrase = (alternatives: string) => new RegExp(`(^| )(?:${alternatives})(?= |$)`, 'g');
const has = (re: RegExp, text: string) => {
  re.lastIndex = 0;
  const hit = re.test(text);
  re.lastIndex = 0;
  return hit;
};
const cut = (re: RegExp, text: string) => text.replace(re, `$1${CUT}`);

// ── Yêu cầu không có API: thao tác thay khách, hoặc dữ liệu riêng / không công khai ──────────────

/** Động từ thao tác: bot không tự thực hiện bất kỳ hành động nào (đặt, hủy, tạo mã, sửa tài khoản...). */
const ACTION = phrase(
  'dat hang|dat mua|dat sach|dat don|dat giup|len don|chot don|mua giup|mua ho|mua dum|mua gium|' +
    'them (?:vao )?gio(?: hang)?|bo vao gio|huy(?: don(?: hang)?)?|tao (?:ma|don|tai khoan|coupon|voucher)|' +
    'cap ma|tang ma|gui ma|ap ma|ap dung ma|doi mat khau|dat lai mat khau|cap nhat|sua (?:don|dia chi|thong tin)|' +
    'doi dia chi|xoa (?:tai khoan|don|gio)|thanh toan|hoan tien|tra hang|doi hang|giu (?:hang|sach|cho)|' +
    'dang ky|dang nhap|giao (?:ngay|gap)',
);
/** "giúp/hộ/dùm/nhờ": chắc chắn là nhờ làm. */
const STRONG_REQUEST = phrase('giup|ho|dum|gium|lam on|nho');
/** "cho mình", "muốn": nhờ làm, trừ khi câu là câu hỏi ("cho mình hỏi phí thanh toán"). */
const WEAK_REQUEST = phrase('cho (?:minh|toi|em|tui)|muon|can');
const QUESTION = phrase(
  'the nao|nhu nao|lam sao|lam the nao|cach|bao lau|bao nhieu|co duoc|duoc khong|duoc ko|duoc k|o dau|' +
    'khi nao|chinh sach|quy dinh|phi|hoi|co the|ra sao|gi|khong|ko|chua|nao',
);

export type Unsupported =
  | { kind: 'action' }
  | { kind: 'no_data'; topic: 'order' | 'coupon' | 'account' | 'restock' | 'store_info'; hint: string };

const NO_DATA: { topic: Extract<Unsupported, { kind: 'no_data' }>['topic']; re: RegExp; hint: string }[] = [
  {
    topic: 'order',
    re: phrase(
      'don (?:hang )?(?:cua )?(?:minh|toi|em|tui)|ma don|ma van don|tra cuu don|kiem tra don|tinh trang don|' +
        'trang thai don|don (?:hang )?(?:da |dang )?(?:giao|toi|den) (?:chua|dau)|lich su mua|da mua (?:nhung )?gi',
    ),
    hint: 'Bạn xem đơn ở mục Tài khoản > Đơn hàng, hoặc trang Tra cứu đơn hàng (nhập mã đơn và email).',
  },
  {
    topic: 'account',
    re: phrase(
      'tai khoan (?:cua )?(?:minh|toi|em|tui)|mat khau (?:cua )?(?:minh|toi|em|tui)|thong tin ca nhan|diem (?:thuong|tich luy)|so du',
    ),
    hint: 'Bạn xem và cập nhật ở mục Tài khoản sau khi đăng nhập.',
  },
  {
    topic: 'restock',
    re: phrase('(?:khi nao|bao gio|bao lau) (?:thi )?(?:co|ve|nhap) (?:lai )?hang|nhap them|co hang lai|ve hang'),
    hint: 'Mình chưa có thông tin về lịch nhập hàng.',
  },
  {
    topic: 'store_info',
    re: phrase(
      'dia chi (?:shop|cua hang)|(?:shop|cua hang) o dau|gio mo cua|mo cua (?:luc|may gio|den)|hotline|so dien thoai (?:shop|cua hang)',
    ),
    hint: 'Mình chưa có thông tin địa chỉ hay giờ mở cửa.',
  },
];
/** Danh sách mã giảm giá / sách đang khuyến mãi: không có API công khai. Hỏi CÁCH dùng mã thì vẫn trả lời được. */
const COUPON = phrase('ma giam gia|ma khuyen mai|ma giam|ma uu dai|voucher|coupon|khuyen mai|giam gia|sale|flash sale|uu dai');
const COUPON_USAGE = phrase('dung|ap dung|nhap|su dung|cach|the nao|lam sao|duoc khong|duoc ko|ai|khach');

/** Trả về lý do không thể thực hiện, hoặc null nếu có API trả lời được. */
export function detectUnsupported(message: string): Unsupported | null {
  const text = normalize(message);
  if (!text) return null;
  if (has(ACTION, text)) {
    const startsWithAction = (() => {
      ACTION.lastIndex = 0;
      const m = ACTION.exec(text);
      ACTION.lastIndex = 0;
      return m?.index === 0;
    })();
    const question = has(QUESTION, text);
    if (has(STRONG_REQUEST, text) || (!question && (has(WEAK_REQUEST, text) || startsWithAction))) {
      return { kind: 'action' };
    }
  }
  for (const d of NO_DATA) if (has(d.re, text)) return { kind: 'no_data', topic: d.topic, hint: d.hint };
  if (has(COUPON, text) && !has(COUPON_USAGE, text)) {
    return {
      kind: 'no_data',
      topic: 'coupon',
      hint: 'Mình không tra cứu được danh sách mã hay chương trình khuyến mãi; thành viên nhập mã ở bước thanh toán.',
    };
  }
  return null;
}

// ── Câu hỏi về sách: ánh xạ sang tham số của GET /books, /books/best-sellers, /books/new-arrivals ──

export type CatalogSort = 'sold_desc' | 'created_desc' | 'price_asc' | 'price_desc' | 'rating_desc';

/** Cụm chỉ cách sắp xếp. "bán chạy" để nguyên thì "chạy" khớp nhầm tên sách như "Chạy Bộ Cho Người Mới...". */
const SORTS: [CatalogSort, RegExp][] = [
  [
    'sold_desc',
    phrase(
      'ban chay(?: nhat)?|pho bien(?: nhat)?|nhieu nguoi mua|mua nhieu(?: nhat)?|hot nhat|best ?sell(?:er|ers|ing)?|top sell(?:er|ers|ing)?',
    ),
  ],
  ['created_desc', phrase('sach moi|moi nhat|moi ve|moi ra|moi phat hanh|moi xuat ban|vua ra|vua ve|new arrivals?')],
  ['price_asc', phrase('re nhat|gia re nhat|gia thap nhat|gia re|gia mem')],
  ['price_desc', phrase('dat nhat|gia cao nhat|mac nhat')],
  ['rating_desc', phrase('danh gia cao(?: nhat)?|danh gia tot(?: nhat)?|rating cao|nhieu sao|hay nhat|duoc khen')],
];

/** Hỏi chi tiết một cuốn: cần GET /books/:slug (mô tả, số trang, NXB...). */
const DETAIL = phrase(
  'noi dung|noi ve|ke ve|tom tat|gioi thieu|bao nhieu trang|so trang|nha xuat ban|nxb|nam xuat ban|xuat ban nam|ngon ngu|mo ta',
);

const UNDER = 'duoi|nho hon|it hon|re hon|khong qua|toi da|den|toi';
const OVER = 'tren|lon hon|nhieu hon|cao hon|tu|it nhat|toi thieu';
const UNIT = 'k|nghin|ngan|tr|trieu|cu|d|dong|vnd';
const MONEY = String.raw`(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(${UNIT})?(?![a-z0-9])`;
const PRICE_UNDER = new RegExp(String.raw`(?:^|[^a-z])(?:${UNDER})\s*${MONEY}`);
const PRICE_OVER = new RegExp(String.raw`(?:^|[^a-z])(?:${OVER})\s*${MONEY}`);
/** Cùng biểu thức giá nhưng trên chữ đã normalize (dấu chấm phẩy thành dấu cách), để xóa khỏi từ khóa. */
const PRICE_WORDS = phrase(`(?:${UNDER}|${OVER}|khoang|gia) \\d+(?: \\d{3})*(?:${UNIT})?(?: (?:${UNIT}))?`);

const unaccentLower = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();

function money(num: string, unit: string | undefined) {
  const value = /^\d{1,3}(?:[.,]\d{3})+$/.test(num) ? Number(num.replace(/[.,]/g, '')) : Number(num.replace(',', '.'));
  if (!Number.isFinite(value)) return undefined;
  const scale =
    unit === 'k' || unit === 'nghin' || unit === 'ngan'
      ? 1_000
      : unit === 'tr' || unit === 'trieu' || unit === 'cu'
        ? 1_000_000
        : unit
          ? 1
          : value < 1_000
            ? 1_000 // "dưới 100" hiểu là 100.000đ
            : 1;
  return Math.round(value * scale);
}

export interface CatalogPlan {
  sort: CatalogSort | null;
  minPrice?: number;
  maxPrice?: number;
  wantsDetail: boolean;
  /** Tin nhắn đã normalize, bỏ các cụm đã hiểu (sắp xếp, giá): phần còn lại để tìm danh mục / từ khóa. */
  text: string;
}

export function planCatalogQuery(message: string): CatalogPlan {
  let text = normalize(message);
  let sort: CatalogSort | null = null;
  for (const [name, re] of SORTS) {
    if (has(re, text)) {
      sort ??= name;
      text = cut(re, text);
    }
  }
  const raw = unaccentLower(message);
  const under = PRICE_UNDER.exec(raw);
  const over = PRICE_OVER.exec(raw);
  const maxPrice = under ? money(under[1], under[2]) : undefined;
  const minPrice = over ? money(over[1], over[2]) : undefined;
  if (maxPrice !== undefined || minPrice !== undefined) text = cut(PRICE_WORDS, text);
  return {
    sort,
    ...(minPrice !== undefined && { minPrice }),
    ...(maxPrice !== undefined && { maxPrice }),
    wantsDetail: has(DETAIL, text),
    text: text.replace(/\s+/g, ' ').trim(),
  };
}

/**
 * Từ khóa có trọng số (dùng đo độ liên quan và nhận biết câu chào): cụm hai từ liền nhau (trọng số 2) vì
 * tiếng Việt ghép từ theo âm tiết, và từ đơn (trọng số 1). Chỉ gồm a-z0-9.
 */
export function searchTerms(message: string): [string, number][] {
  const terms = new Map<string, number>();
  for (const run of keywordRuns(planCatalogQuery(message).text)) {
    for (let i = 0; i + 1 < run.length; i++) terms.set(`${run[i]} ${run[i + 1]}`, 2);
    for (const w of run) if (!terms.has(w)) terms.set(w, 1);
  }
  return [...terms.entries()].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length).slice(0, 14);
}

/** Các đoạn từ liền nhau không chứa từ dừng. */
function keywordRuns(text: string): string[][] {
  const runs: string[][] = [];
  let run: string[] = [];
  for (const w of text.split(' ')) {
    if (!w || w.length < 2 || STOPWORDS.has(w)) {
      if (run.length) runs.push(run);
      run = [];
    } else run.push(w);
  }
  if (run.length) runs.push(run);
  return runs;
}

/**
 * Chuỗi thử lần lượt cho tham số `q` của GET /books (API so khớp chuỗi con trên tên sách, tác giả, NXB):
 * cả đoạn trước (dài trước), rồi các cụm hai từ. Bỏ từ đơn quá ngắn vì so chuỗi con sẽ khớp bừa.
 */
export function searchPhrases(text: string, max = 4): string[] {
  const runs = keywordRuns(text).sort((a, b) => b.length - a.length);
  const out: string[] = [];
  const push = (p: string) => {
    if (p.length >= 3 && !out.includes(p)) out.push(p);
  };
  for (const run of runs) if (run.length > 1 || run[0].length >= 4) push(run.join(' '));
  for (const run of runs) for (let i = 0; i + 1 < run.length && run.length > 2; i++) push(`${run[i]} ${run[i + 1]}`);
  return out.slice(0, max);
}

export function asksBestSellers(message: string) {
  return planCatalogQuery(message).sort === 'sold_desc';
}
