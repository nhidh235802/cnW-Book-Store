import sanitizeHtml from 'sanitize-html';

/**
 * HTML bài blog được chèn thẳng vào trang storefront nên chỉ giữ thẻ định dạng, liên kết và ảnh.
 * Script, style, iframe, thuộc tính sự kiện và URL `javascript:`/`data:` đều bị bỏ.
 */
const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [...sanitizeHtml.defaults.allowedTags, 'img'],
  allowedAttributes: {
    a: ['href', 'title', 'target', 'rel'],
    img: ['src', 'alt', 'title', 'width', 'height'],
    td: ['colspan', 'rowspan'],
    th: ['colspan', 'rowspan', 'scope'],
  },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesByTag: { img: ['http', 'https'] },
  transformTags: {
    // Liên kết mở tab mới không được cầm `window.opener` của trang cửa hàng.
    a: (tagName, attribs) => ({
      tagName,
      attribs: attribs.target
        ? { ...attribs, rel: 'noopener noreferrer' }
        : attribs,
    }),
  },
};

export const cleanBlogHtml = (html: string) =>
  sanitizeHtml(html, OPTIONS).trim();

/** Còn chữ hoặc ảnh để hiển thị hay không (HTML đã làm sạch). */
export const hasVisibleContent = (html: string) =>
  /<img\s/i.test(html) ||
  sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} })
    .replace(/&nbsp;/g, ' ')
    .trim().length > 0;
