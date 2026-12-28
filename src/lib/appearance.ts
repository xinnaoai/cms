export const DEFAULT_BRAND = '#1a56a8';

const SYSTEM = "system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif";
const SERIF = "Charter, 'Bitstream Charter', 'Sitka Text', Cambria, Georgia, serif";

/** 只用访客设备自带的字体：不用下载，也不会把访客信息发给字体服务商。 */
export const FONTS = {
  modern: { label: '现代（系统默认）', heading: SYSTEM, body: SYSTEM },
  classic: { label: '经典无衬线', heading: "'Helvetica Neue', Helvetica, Arial, sans-serif", body: "'Helvetica Neue', Helvetica, Arial, sans-serif" },
  geometric: { label: '几何感无衬线', heading: 'Avenir, Montserrat, Corbel, sans-serif', body: 'Avenir, Montserrat, Corbel, sans-serif' },
  editorial: { label: '衬线标题 + 无衬线正文', heading: SERIF, body: SYSTEM },
  serif: { label: '全部衬线', heading: SERIF, body: SERIF },
};
export type FontKey = keyof typeof FONTS;
export const isFont = (value: string): value is FontKey => Object.hasOwn(FONTS, value);

export const isHexColor = (value: string) => /^#[0-9a-f]{6}$/i.test(value);

/** 颜色与白色的对比度。按钮是白字，低于 4.5 就看不清。 */
export function contrastWithWhite(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

/** 写在 <html> 上的样式变量，其他颜色在 site.css 里由品牌色推算。 */
export function themeStyle(brandColor: string, font: string) {
  const { heading, body } = FONTS[isFont(font) ? font : 'modern'];
  return `--color-brand:${isHexColor(brandColor) ? brandColor : DEFAULT_BRAND};--font-heading:${heading};--font-body:${body}`;
}

export const SOCIALS = [
  { key: 'linkedin', label: 'LinkedIn', hosts: ['linkedin.com'], example: 'https://www.linkedin.com/company/…' },
  { key: 'facebook', label: 'Facebook', hosts: ['facebook.com', 'fb.com'], example: 'https://www.facebook.com/…' },
  { key: 'youtube', label: 'YouTube', hosts: ['youtube.com', 'youtu.be'], example: 'https://www.youtube.com/@…' },
  { key: 'instagram', label: 'Instagram', hosts: ['instagram.com'], example: 'https://www.instagram.com/…' },
  { key: 'x', label: 'X', hosts: ['x.com', 'twitter.com'], example: 'https://x.com/…' },
  { key: 'tiktok', label: 'TikTok', hosts: ['tiktok.com'], example: 'https://www.tiktok.com/@…' },
  { key: 'whatsapp', label: 'WhatsApp', hosts: ['wa.me', 'whatsapp.com'], example: 'https://wa.me/国家区号加号码' },
] as const;
export type SocialKey = (typeof SOCIALS)[number]['key'];

/** 检查社交链接，返回规范网址；网址不属于对应平台时返回 null。 */
export function cleanSocialUrl(input: string, hosts: readonly string[]) {
  if (!input) return '';
  const url = URL.parse(/^[a-z][a-z\d+.-]*:/i.test(input) ? input : `https://${input}`);
  if (!url || !/^https?:$/.test(url.protocol) || url.username || url.password) return null;
  if (!hosts.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))) return null;
  url.protocol = 'https:';
  return url.href;
}

export const HOME_SECTIONS = { categories: '产品分类', products: '产品', posts: '最新文章' };
export type HomeSection = keyof typeof HOME_SECTIONS;

/** 首页板块存成 "products,-posts,categories"：按显示顺序排列，减号表示隐藏。 */
export function parseSections(value: string) {
  const all = Object.keys(HOME_SECTIONS) as HomeSection[];
  const result: { key: HomeSection; show: boolean }[] = [];
  for (const item of value.split(',')) {
    const key = all.find((name) => name === item.replace(/^-/, ''));
    if (key && !result.some((section) => section.key === key)) result.push({ key, show: !item.startsWith('-') });
  }
  for (const key of all) if (!result.some((section) => section.key === key)) result.push({ key, show: true });
  return result;
}
