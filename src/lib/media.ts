export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

const KEY_PATTERN = /^\d{4}\/\d{2}\/[0-9a-f-]{36}\.(jpg|png|webp|gif|avif)$/;
export const isMediaKey = (key: string) => KEY_PATTERN.test(key);
/** 找出一段文字或 HTML 里用到的全部图片。 */
export const findMediaKeys = (text: string) => new Set(text.match(/\d{4}\/\d{2}\/[0-9a-f-]{36}\.(?:jpg|png|webp|gif|avif)/g));
export const mediaUrl = (key: string) => `/media/${key}`;

/** 最宽 800 像素的小图，用在列表和缩略图。没有小图时，这个地址返回原图。 */
export const smallKey = (key: string) => `small/${key}`;
export const smallUrl = (key: string) => mediaUrl(smallKey(key));
/** 让浏览器按屏幕大小选图，配合 sizes 使用。 */
export const mediaSrcset = (key: string) => `${smallUrl(key)} 800w, ${mediaUrl(key)} 2000w`;

/** 按文件头识别图片类型，不信任浏览器上报的类型。不接受 SVG，因为它可以携带脚本。 */
export function detectImage(bytes: Uint8Array): { ext: string; type: string } | null {
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: 'jpg', type: 'image/jpeg' };
  if (bytes[0] === 0x89 && ascii(1, 8) === 'PNG\r\n\x1a\n') return { ext: 'png', type: 'image/png' };
  if (/^GIF8[79]a$/.test(ascii(0, 6))) return { ext: 'gif', type: 'image/gif' };
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return { ext: 'webp', type: 'image/webp' };
  if (ascii(4, 8) === 'ftyp' && /^avi[fs]$/.test(ascii(8, 12))) return { ext: 'avif', type: 'image/avif' };
  return null;
}

/** 正文里的图片滚动到附近时才加载。 */
export const lazyImages = (html: string) => html.replace(/<img /g, '<img loading="lazy" ');

export function newMediaKey(ext: string, now = new Date()) {
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${now.getUTCFullYear()}/${month}/${crypto.randomUUID()}.${ext}`;
}
