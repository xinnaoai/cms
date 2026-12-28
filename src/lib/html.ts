import sanitizeHtml from 'sanitize-html';

const COLOR = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]{5,40}\)|[a-z]{3,20})$/i;
const SIZE = /^\d{1,4}(\.\d{1,4})?(px|pt|em|rem|%)$/;
const AUTO = /^(auto|0|0px)$/;

/** 只保留编辑器会产生的标签和格式，去掉脚本、事件属性和其他内联样式。 */
export function cleanHtml(html: string) {
  return sanitizeHtml(html, {
    allowedTags: [
      'p', 'br', 'h2', 'h3', 'h4', 'strong', 'em', 'u', 's', 'sub', 'sup', 'span', 'code', 'pre', 'blockquote',
      'ul', 'ol', 'li', 'hr', 'a', 'img',
      'table', 'caption', 'colgroup', 'col', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
    ],
    allowedAttributes: {
      '*': ['style'],
      a: ['href', 'target', 'rel', 'title'],
      img: ['src', 'alt', 'title', 'width', 'height'],
      ol: ['start'],
      col: ['span'],
      th: ['colspan', 'rowspan', 'scope'],
      td: ['colspan', 'rowspan'],
    },
    // 不在这里的样式一律去掉，例如定位、背景图片，避免内容盖住页面或加载外部资源
    allowedStyles: {
      '*': {
        color: [COLOR],
        'background-color': [COLOR],
        'font-size': [SIZE],
        'text-align': [/^(left|center|right|justify)$/],
        'text-decoration': [/^(underline|line-through)( (underline|line-through))?$/],
        'padding-left': [SIZE],
        'padding-inline-start': [SIZE],
        'list-style-type': [/^[a-z-]{3,30}$/],
        'vertical-align': [/^(top|middle|bottom)$/],
        width: [SIZE],
        height: [SIZE],
        'border-width': [SIZE],
        'border-style': [/^(solid|dotted|dashed|double|none|hidden)$/],
        'border-color': [COLOR],
      },
      // 图片和表格的左、中、右对齐
      img: { float: [/^(left|right)$/], display: [/^block$/], 'margin-left': [AUTO], 'margin-right': [AUTO] },
      table: { float: [/^(left|right)$/], 'margin-left': [AUTO], 'margin-right': [AUTO] },
    },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, { target, ...attribs }) => ({
        tagName,
        attribs: target === '_blank' ? { ...attribs, target, rel: 'noopener noreferrer' } : attribs,
      }),
    },
  });
}
