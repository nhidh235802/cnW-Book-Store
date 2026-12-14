import { detectUnsupported, planCatalogQuery, searchPhrases } from './intent';

describe('chatbot intent: yêu cầu không có API', () => {
  it.each([
    'Hủy đơn hàng giúp mình',
    'đặt hàng cho mình cuốn Đắc Nhân Tâm',
    'thêm vào giỏ hàng giùm mình 2 cuốn',
    'tạo mã giảm giá 50% cho mình',
    'đổi mật khẩu giúp tôi',
    'Mình muốn hủy đơn',
    'huỷ đơn',
  ])('nhờ thao tác → không thể thực hiện: %s', (msg) => {
    expect(detectUnsupported(msg)).toEqual({ kind: 'action' });
  });

  it.each([
    ['đơn hàng của mình giao chưa?', 'order'],
    ['kiểm tra đơn DH12345', 'order'],
    ['shop đang có mã giảm giá nào không', 'coupon'],
    ['sách nào đang khuyến mãi', 'coupon'],
    ['khi nào có hàng lại cuốn này', 'restock'],
    ['địa chỉ shop ở đâu', 'store_info'],
  ])('không có dữ liệu → không thể thực hiện: %s', (msg, topic) => {
    expect(detectUnsupported(msg)).toMatchObject({ kind: 'no_data', topic });
  });

  it.each([
    'phí ship bao nhiêu?',
    'đổi trả như thế nào?',
    'hủy đơn có mất phí không?',
    'thanh toán bằng gì được?',
    'mã giảm giá dùng như thế nào?',
    'cho mình hỏi sách lịch sử',
    'giúp mình tìm sách của Nguyễn Nhật Ánh',
    'Mình muốn mua sách thiếu nhi',
    'sách bán chạy nhất',
  ])('câu hỏi có API trả lời được: %s', (msg) => {
    expect(detectUnsupported(msg)).toBeNull();
  });
});

describe('chatbot intent: tham số cho API catalog', () => {
  it('"bán chạy" → sort sold_desc, không thành từ khóa "chạy"', () => {
    const plan = planCatalogQuery('Sách nào bán chạy nhất vậy shop?');
    expect(plan.sort).toBe('sold_desc');
    expect(searchPhrases(plan.text)).toEqual([]);
  });

  it('"chạy bộ" vẫn là từ khóa', () => {
    const plan = planCatalogQuery('có sách về chạy bộ không');
    expect(plan.sort).toBeNull();
    expect(searchPhrases(plan.text)).toContain('chay');
  });

  it.each([
    ['sách mới về', 'created_desc'],
    ['cuốn nào rẻ nhất', 'price_asc'],
    ['sách đắt nhất', 'price_desc'],
    ['sách được đánh giá cao', 'rating_desc'],
  ])('%s → %s', (msg, sort) => {
    expect(planCatalogQuery(msg).sort).toBe(sort);
  });

  it.each([
    ['sách dưới 100k', undefined, 100_000],
    ['sách dưới 100.000đ', undefined, 100_000],
    ['sách trên 200 nghìn', 200_000, undefined],
    ['sách từ 50k đến 150k', 50_000, 150_000],
    ['sách dưới 1 triệu', undefined, 1_000_000],
    ['sách dưới 100', undefined, 100_000],
  ])('khoảng giá: %s', (msg, min, max) => {
    const plan = planCatalogQuery(msg);
    expect(plan.minPrice).toBe(min);
    expect(plan.maxPrice).toBe(max);
    expect(searchPhrases(plan.text)).toEqual([]);
  });

  it('số trong tên sách không bị hiểu là giá', () => {
    const plan = planCatalogQuery('Bản Trường Ca Mallemaroking tập 1');
    expect(plan.maxPrice).toBeUndefined();
    // "bản" trùng từ dừng "bạn" nên bị bỏ; vẫn còn cụm "truong ca" để API khớp tên sách.
    expect(searchPhrases(plan.text)).toEqual(['truong ca mallemaroking tap', 'truong ca', 'ca mallemaroking', 'mallemaroking tap']);
  });

  it('hỏi nội dung / số trang → cần API chi tiết', () => {
    expect(planCatalogQuery('cuốn Đắc Nhân Tâm nói về gì').wantsDetail).toBe(true);
    expect(planCatalogQuery('sách này bao nhiêu trang').wantsDetail).toBe(true);
    expect(planCatalogQuery('giá cuốn Đắc Nhân Tâm').wantsDetail).toBe(false);
  });

  it('cụm từ khóa: cả đoạn trước, rồi cụm hai từ', () => {
    const plan = planCatalogQuery('sách lịch sử việt nam');
    expect(searchPhrases(plan.text)).toEqual(['lich su viet nam', 'lich su', 'su viet', 'viet nam']);
  });
});
