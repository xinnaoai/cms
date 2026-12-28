export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

const KEY_PATTERN = /^\d{4}\/\d{2}\/[0-9a-f-]{36}\.(jpg|png|webp|gif|avif)$/;
export const isMediaKey = (key: string) => KEY_PATTERN.test(key);
export const mediaUrl = (key: string) => `/media/${key}`;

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

export function newMediaKey(ext: string, now = new Date()) {
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${now.getUTCFullYear()}/${month}/${crypto.randomUUID()}.${ext}`;
}
