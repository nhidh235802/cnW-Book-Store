import { normalize } from './chat-guard/text';
import { ApiRetriever, asksBestSellers, type CatalogApi, searchTerms } from './retrieval';

describe('chatbot retrieval terms', () => {
  it('bỏ dấu tiếng Việt, kể cả đ', () => {
    expect(normalize('Đắc Nhân Tâm – Dale Carnegie!')).toBe('dac nhan tam dale carnegie');
  });

  it('bỏ từ hỏi đáp, giữ cụm hai từ với trọng số cao hơn', () => {
    const terms = new Map(searchTerms('Shop ơi, có sách lịch sử Việt Nam nào không?'));
    expect(terms.get('lich su')).toBe(2);
    expect(terms.get('su viet')).toBe(2);
    expect(terms.get('viet nam')).toBe(2);
    expect(terms.get('lich')).toBe(1);
    expect(terms.has('sach')).toBe(false);
    expect(terms.has('co')).toBe(false);
    expect(terms.has('khong')).toBe(false);
  });

  it('không ghép cụm qua từ dừng', () => {
    const terms = new Map(searchTerms('tiểu thuyết của Nguyễn Nhật Ánh'));
    expect(terms.has('thuyet nguyen')).toBe(false);
    expect(terms.get('nguyen nhat')).toBe(2);
    expect(terms.get('nhat anh')).toBe(2);
  });

  it('câu chỉ có từ dừng thì không có từ khóa', () => {
    expect(searchTerms('Chào shop, cho mình hỏi với')).toEqual([]);
  });

  it('"bán chạy" là ý định xếp hạng, không phải từ khóa', () => {
    expect(asksBestSellers('Sách nào bán chạy nhất vậy shop?')).toBe(true);
    expect(asksBestSellers('cho mình xem best seller')).toBe(true);
    expect(searchTerms('Sách nào bán chạy nhất vậy shop?')).toEqual([]);
    const terms = new Map(searchTerms('sách lịch sử bán chạy Việt Nam'));
    expect(terms.has('chay')).toBe(false);
    expect(terms.has('su viet')).toBe(false);
  });

  it('chỉ chứa a-z0-9 và khoảng trắng', () => {
    for (const [term] of searchTerms("100% _sale_ 'OR 1=1 -- harry potter")) {
      expect(term).toMatch(/^[a-z0-9 ]+$/);
    }
  });
});

// ── ApiRetriever: chỉ gọi các hàm sau API công khai, với đúng tham số ──────────────────────────

const card = (title: string, extra: Record<string, unknown> = {}) => ({
  id: `id-${title}`,
  slug: normalize(title).replace(/ /g, '-'),
  title,
  coverUrl: null,
  authors: [{ id: 'a1', name: 'Tác Giả A', slug: 'tac-gia-a' }],
  price: 100000,
  salePrice: null,
  ratingAvg: 0,
  ratingCount: 0,
  favoriteCount: 0,
  stock: 5,
  inStock: true,
  ...extra,
});

function fakeCatalog(byQuery: (q: Record<string, unknown>) => ReturnType<typeof card>[] = () => []) {
  const calls: Record<string, unknown>[] = [];
  const details: string[] = [];
  const api = {
    list: async (q: Record<string, unknown>) => {
      const params = { ...q };
      calls.push(params);
      return { items: byQuery(params), meta: { page: 1, limit: 6, total: 0, totalPages: 0 } };
    },
    categoryTree: async () => [
      { id: 'c-ls', name: 'Lịch sử', slug: 'lich-su', children: [] },
      { id: 'c-tn', name: 'Sách thiếu nhi', slug: 'sach-thieu-nhi', children: [] },
    ],
    detail: async (slug: string) => {
      details.push(slug);
      return { ...card('Chi Tiết'), description: 'Mô tả sách', categories: [], publisher: { id: 'p', name: 'NXB Trẻ', slug: 'tre' }, pageCount: 320, publishYear: 2020, language: 'vi' };
    },
  } as unknown as CatalogApi;
  const settings = { all: async () => ({ shipping_fee: 30000, return_window_days: 7, banking_qr_ttl_minutes: 10 }) };
  return { retriever: new ApiRetriever(api, settings), calls, details };
}

describe('ApiRetriever', () => {
  it('"sách bán chạy" → GET /books/best-sellers (sort sold_desc), không tìm chữ "chạy"', async () => {
    const { retriever, calls } = fakeCatalog(() => [card('Bản Trường Ca')]);
    const r = await retriever.retrieve('Sách nào bán chạy nhất?');
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ sort: 'sold_desc', limit: 6 });
    expect(calls[0].q).toBeUndefined();
    expect(r.context).toContain('bán chạy nhất trước');
    expect(r.books.map((b) => b.title)).toEqual(['Bản Trường Ca']);
  });

  it('nhắc tên danh mục → categoryId; khoảng giá → minPrice/maxPrice', async () => {
    const { retriever, calls } = fakeCatalog((q) => (q.categoryId ? [card('Sử Ta')] : []));
    await retriever.retrieve('sách thiếu nhi dưới 100k');
    expect(calls[0]).toMatchObject({ categoryId: ['c-tn'], maxPrice: 100000 });
    expect(calls[0].q).toBeUndefined();
  });

  it('từ khóa → GET /books?q=, thử cả đoạn trước rồi cụm hai từ', async () => {
    const { retriever, calls } = fakeCatalog((q) => (q.q === 'nguyen nhat' ? [card('Mắt Biếc')] : []));
    const r = await retriever.retrieve('tiểu thuyết của Nguyễn Nhật Ánh');
    expect(calls.map((c) => c.q)).toEqual(['nguyen nhat anh', 'tieu thuyet', 'nguyen nhat']);
    expect(r.books.map((b) => b.title)).toEqual(['Mắt Biếc']);
    expect(r.context).toContain('chứa "nguyen nhat"');
  });

  it('không có sách khớp → gợi ý bán chạy còn hàng, và nói rõ là không có', async () => {
    const { retriever, calls } = fakeCatalog((q) => (q.inStock ? [card('Gợi Ý')] : []));
    const r = await retriever.retrieve('harry potter');
    expect(calls.at(-1)).toMatchObject({ sort: 'sold_desc', inStock: true });
    expect(r.context).toContain('không có sách khớp');
    // Sách gợi ý không được tính là tài liệu khớp câu hỏi.
    expect(r.documents.some((d) => d.includes('goi y'))).toBe(false);
  });

  it('hỏi nội dung → gọi thêm GET /books/:slug cho cuốn đầu tiên', async () => {
    const { retriever, details } = fakeCatalog((q) => (q.q ? [card('Đắc Nhân Tâm')] : []));
    const r = await retriever.retrieve('cuốn Đắc Nhân Tâm nói về gì');
    expect(details).toEqual(['dac-nhan-tam']);
    expect(r.context).toContain('Số trang: 320');
    expect(r.context).toContain('Nhà xuất bản: NXB Trẻ');
  });

  it('chính sách lấy từ GET /settings', async () => {
    const { retriever } = fakeCatalog();
    const r = await retriever.retrieve('phí ship bao nhiêu');
    expect(r.context).toContain('Phí giao hàng: 30.000đ');
    expect(r.context).toContain('trong 7 ngày');
  });
});
