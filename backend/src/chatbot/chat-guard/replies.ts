/** Câu trả lời mẫu: thân thiện, không lộ lý do kỹ thuật. Mỗi câu ứng với một lý do chặn. */
export const REPLIES = {
  rateLimited: 'Bạn nhắn hơi nhanh, thử lại sau ít phút nhé.',
  empty: 'Bạn muốn hỏi gì về sách hay dịch vụ của shop? Mình sẵn sàng giúp nhé.',
  tooLong: (max: number) => `Câu hỏi hơi dài, bạn rút gọn trong khoảng ${max} ký tự giúp mình nhé.`,
  refused:
    'Mình không thể làm theo yêu cầu này. Mình có thể giúp bạn tìm sách hoặc giải đáp về giao hàng, thanh toán, đổi trả nhé.',
  outOfScope: 'Mình chỉ hỗ trợ về sản phẩm và dịch vụ của shop. Bạn cần hỏi gì về sản phẩm không?',
  greeting:
    'Chào bạn! Mình có thể giúp tìm sách theo tên, tác giả, thể loại, hoặc giải đáp về phí giao hàng, thanh toán và đổi trả.',
  cannotAct: (contact: string) =>
    `Xin lỗi, mình không thể thực hiện hành động này. Mình chỉ tra cứu được thông tin sách và chính sách mua hàng; ` +
    `bạn thao tác trực tiếp trên website hoặc liên hệ ${contact} nhé.`,
  noData: (hint: string, contact: string) =>
    `Xin lỗi, mình không thể thực hiện yêu cầu này vì không có nguồn dữ liệu để tra cứu. ${hint} ` +
    `Cần hỗ trợ thêm, bạn liên hệ ${contact} nhé.`,
  busy: (contact: string) => `Trợ lý đang bận, bạn liên hệ ${contact} hoặc thử lại sau nhé.`,
  failed: (contact: string) =>
    `Xin lỗi, mình chưa trả lời được câu này. Bạn thử hỏi cách khác, hoặc liên hệ ${contact} nhé.`,
} as const;
