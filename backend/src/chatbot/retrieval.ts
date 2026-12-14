import { BookQueryDto } from '../catalog/dto/catalog-query.dto';
import type { CatalogService } from '../catalog/catalog.service';
import type { SettingsService } from '../settings/settings.service';
import { hasWord, normalize } from './chat-guard/text';
import { type CatalogPlan, planCatalogQuery, searchPhrases } from './intent';

export { asksBestSellers, searchTerms } from './intent';

/**
 * Bước "database" của RAG, CHỈ qua các API công khai có sẵn (không tự viết SQL):
 * - GET /books?q=&categoryId=&minPrice=&maxPrice=&sort=   → CatalogService.list
 * - GET /books/best-sellers, /books/new-arrivals          → CatalogService.list với sort tương ứng
 * - GET /books/:slug                                      → CatalogService.detail (khi hỏi nội dung, số trang...)
 * - GET /categories                                       → CatalogService.categoryTree
 * - GET /settings                                         → SettingsService.all (phí ship, hạn trả hàng...)
 * Không đọc đơn hàng, tài khoản hay dữ liệu riêng của khách.
 */

const MAX_BOOKS = 6;

export interface ContextBook {
  id: string;
  slug: string;
  title: string;
  coverUrl: string | null;
  price: number;
  salePrice: number | null;
  inStock: boolean;
}

export interface RetrievedContext {
  /** Văn bản ngữ cảnh gửi cho model (chưa bọc <context>). */
  context: string;
  /** Tài liệu đã chuẩn hóa để đo độ liên quan: sách khớp câu hỏi + chính sách (không gồm sách gợi ý dự phòng). */
  documents: string[];
  /** Sách có trong ngữ cảnh, để gắn link khi câu trả lời nhắc tên. */
  books: ContextBook[];
}

export interface Retriever {
  retrieve(query: string): Promise<RetrievedContext>;
}

/** Phần của CatalogService / SettingsService mà chatbot được phép dùng (đúng các hàm sau API công khai). */
export type CatalogApi = Pick<CatalogService, 'list' | 'categoryTree' | 'detail'>;
export type SettingsApi = Pick<SettingsService, 'all'>;

type BookCard = Awaited<ReturnType<CatalogService['list']>>['items'][number];
type BookDetail = Awaited<ReturnType<CatalogService['detail']>>;
interface CategoryNode {
  id: string;
  name: string;
  children?: CategoryNode[];
}

const vnd = (n: number) => `${Number(n).toLocaleString('vi-VN')}đ`;

/** Từ khóa của các câu hỏi về dịch vụ, dùng đo độ liên quan (không gửi cho model). */
const POLICY_KEYWORDS =
  'phi ship giao hang van chuyen thanh toan chuyen khoan qr cod tra tien nhan hang doi tra tra hang hoan tien ' +
  'don hang dat hang tra cuu ma don lien he khieu nai tai khoan dang nhap dang ky ma giam gia khuyen mai coupon ' +
  'voucher thanh vien seal bao lau may ngay huy don';

const SORT_LABEL: Record<NonNullable<CatalogPlan['sort']>, string> = {
  sold_desc: 'bán chạy nhất trước (theo số lượng đã bán, giống mục "Sách bán chạy" trên trang chủ)',
  created_desc: 'mới nhất trước',
  price_asc: 'giá thấp nhất trước',
  price_desc: 'giá cao nhất trước',
  rating_desc: 'đánh giá cao nhất trước',
};

export class ApiRetriever implements Retriever {
  constructor(
    private readonly catalog: CatalogApi,
    private readonly settings: SettingsApi,
  ) {}

  async retrieve(query: string): Promise<RetrievedContext> {
    const plan = planCatalogQuery(query);
    const [tree, settings] = await Promise.all([
      this.catalog.categoryTree() as Promise<CategoryNode[]>,
      this.settings.all(),
    ]);
    const categories = flatten(tree);

    // Danh mục được nhắc tên → tham số categoryId (bỏ chữ "Sách" ở đầu tên khi so: "sách thiếu nhi" ~ "thiếu nhi").
    let text = plan.text;
    const pickedCategories = categories.filter((c) => {
      const key = categoryKey(c.name);
      if (!key || !hasWord(text, key)) return false;
      text = ` ${text} `.replace(` ${key} `, ' ban ').trim();
      return true;
    });

    const filters = {
      ...(pickedCategories.length && { categoryId: pickedCategories.map((c) => c.id) }),
      ...(plan.minPrice !== undefined && { minPrice: plan.minPrice }),
      ...(plan.maxPrice !== undefined && { maxPrice: plan.maxPrice }),
    };
    const hasFilter = Object.keys(filters).length > 0;
    const sort = plan.sort ?? 'sold_desc';

    let matched: BookCard[] = [];
    let usedPhrase: string | null = null;
    for (const q of searchPhrases(text)) {
      matched = await this.list({ ...filters, q, sort });
      if (matched.length) {
        usedPhrase = q;
        break;
      }
    }
    const searched = usedPhrase !== null || searchPhrases(text).length > 0;
    // Không có từ khóa (hoặc từ khóa không khớp) nhưng có thể loại / khoảng giá / cách xếp: chỉ lọc theo chúng.
    if (!matched.length && (hasFilter || (plan.sort && !searched))) matched = await this.list({ ...filters, sort });

    const fallback = matched.length ? [] : await this.list({ sort: 'sold_desc', inStock: true });
    const books = matched.length ? matched : fallback;
    const detail = plan.wantsDetail && matched.length ? await this.detail(matched[0].slug) : null;

    const conditions = [
      usedPhrase && `tên sách / tác giả / NXB chứa "${usedPhrase}"`,
      pickedCategories.length && `thể loại ${pickedCategories.map((c) => c.name).join(', ')}`,
      plan.minPrice !== undefined && `giá từ ${vnd(plan.minPrice)}`,
      plan.maxPrice !== undefined && `giá đến ${vnd(plan.maxPrice)}`,
    ].filter(Boolean);
    const heading = matched.length
      ? `## Sách của cửa hàng${conditions.length ? ` (${conditions.join('; ')})` : ''}, xếp ${SORT_LABEL[sort]}`
      : searched || hasFilter
        ? '## Cửa hàng không có sách khớp câu hỏi. Đây là các sách bán chạy để gợi ý'
        : '## Các sách bán chạy của cửa hàng để gợi ý';

    const store = storeFacts(settings);
    const categoryNames = categories.map((c) => c.name).join(', ');
    const context = [
      '## Chính sách cửa hàng',
      store,
      '## Danh mục sách đang có',
      categoryNames || '(chưa có danh mục)',
      heading,
      books.map((b, i) => describe(b, i + 1)).join('\n\n') || '(không có sách)',
      ...(detail ? ['## Chi tiết cuốn đầu tiên', describeDetail(detail)] : []),
    ].join('\n\n');

    return {
      context,
      documents: [
        ...matched.map((b) => normalize([b.title, ...b.authors.map((a) => a.name)].join(' '))),
        ...pickedCategories.map((c) => normalize(c.name)),
        detail ? normalize(`${detail.description ?? ''} ${detail.publisher?.name ?? ''}`) : '',
        normalize(`${store} ${POLICY_KEYWORDS}`),
        normalize(categoryNames),
      ].filter(Boolean),
      books: books.map((b) => ({
        id: b.id,
        slug: b.slug,
        title: b.title,
        coverUrl: b.coverUrl,
        price: Number(b.price),
        salePrice: b.salePrice === null ? null : Number(b.salePrice),
        inStock: b.stock > 0,
      })),
    };
  }

  private async list(params: Partial<BookQueryDto>): Promise<BookCard[]> {
    const page = await this.catalog.list(Object.assign(new BookQueryDto(), params, { limit: MAX_BOOKS }));
    return page.items;
  }

  /** Sách có thể vừa bị ẩn giữa hai lần gọi: lỗi thì bỏ phần chi tiết, không làm hỏng câu trả lời. */
  private detail(slug: string): Promise<BookDetail | null> {
    return this.catalog.detail(slug).catch(() => null);
  }
}

function flatten(nodes: CategoryNode[]): CategoryNode[] {
  return nodes.flatMap((n) => [n, ...flatten(n.children ?? [])]);
}

function categoryKey(name: string) {
  const key = normalize(name).replace(/^sach /, '');
  return key.length >= 3 ? key : '';
}

/** Giá trị lấy từ GET /settings; phần còn lại là quy trình cố định của cửa hàng. */
function storeFacts(settings: Record<string, unknown>) {
  const n = (key: string) => Number(settings[key]);
  return [
    `- Phí giao hàng: ${vnd(n('shipping_fee'))} cho mỗi đơn, không phụ thuộc số lượng sách.`,
    '- Thanh toán: chuyển khoản qua mã QR hoặc COD (trả tiền khi nhận hàng).',
    '- Khách chưa đăng nhập chỉ thanh toán được bằng chuyển khoản và không dùng được mã giảm giá. Thành viên dùng được COD và mã giảm giá.',
    `- Mã QR chuyển khoản có hiệu lực ${n('banking_qr_ttl_minutes')} phút; quá hạn chưa thanh toán thì đơn tự hủy.`,
    `- Trả hàng: thành viên gửi yêu cầu trong ${n('return_window_days')} ngày kể từ khi nhận, trả nguyên đơn, sách phải còn seal. Hoàn tiền phần tiền sách sau giảm giá, không hoàn phí ship.`,
    '- Tra cứu đơn: thành viên xem ở mục Tài khoản > Đơn hàng; khách vãng lai dùng trang Tra cứu đơn hàng với mã đơn và email.',
    '- Hỗ trợ khác: trang Liên hệ (/contact) hoặc mục Khiếu nại trong tài khoản.',
  ].join('\n');
}

function priceLine(price: number, sale: number | null) {
  const p = Number(price);
  const s = sale === null ? null : Number(sale);
  return s !== null && s < p ? `Giá: ${vnd(s)} (giá gốc ${vnd(p)})` : `Giá: ${vnd(p)}`;
}

function describe(b: BookCard, index: number) {
  const authors = b.authors.map((a) => a.name).join(', ');
  const lines = [
    `${index}. "${b.title}"`,
    authors && `Tác giả: ${authors}`,
    priceLine(b.price, b.salePrice),
    b.stock > 0 ? `Còn hàng (${b.stock} cuốn)` : 'Tạm hết hàng',
    b.ratingCount > 0 && `Đánh giá: ${Number(b.ratingAvg)}/5 (${b.ratingCount} lượt)`,
    `Link: /books/${b.slug}`,
  ];
  return lines.filter(Boolean).join('\n   ');
}

function describeDetail(d: BookDetail) {
  const lines = [
    `"${d.title}"`,
    d.categories.length && `Thể loại: ${d.categories.map((c) => c.name).join(', ')}`,
    d.publisher && `Nhà xuất bản: ${d.publisher.name}`,
    d.pageCount && `Số trang: ${d.pageCount}`,
    d.publishYear && `Năm xuất bản: ${d.publishYear}`,
    d.language && `Ngôn ngữ: ${d.language}`,
    d.description && `Mô tả: ${d.description.replace(/\s+/g, ' ').trim().slice(0, 600)}`,
  ];
  return lines.filter(Boolean).join('\n   ');
}
