import { env } from 'cloudflare:workers';
import { SOCIALS } from './appearance';
import { mediaUrl } from './media';
import type { SiteSettings } from './site';

/** 网站的正式网址，不带末尾斜杠。没有配置 SITE_URL 时用当前访问的网址。 */
export const siteOrigin = (current: URL) => ((env.SITE_URL as string) || current.origin).replace(/\/+$/, '');

const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&nbsp;': ' ' };

/** 取第一个有内容的文本作为页面描述：去掉标签，合并空白，控制在 150 字以内。 */
export function describe(...candidates: (string | null | undefined)[]) {
  for (const candidate of candidates) {
    const text = (candidate ?? '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&(?:amp|lt|gt|quot|nbsp);/g, (entity) => ENTITIES[entity])
      .replace(/\s+/g, ' ')
      .trim();
    if (text.length > 150) {
      const cut = text.slice(0, 149);
      // 英文在单词之间断开；中文空格少，直接截断
      const space = cut.lastIndexOf(' ');
      return `${space > 120 ? cut.slice(0, space) : cut}…`;
    }
    if (text) return text;
  }
  return '';
}

/** 面包屑结构化数据，path 是站内路径。 */
export const breadcrumbs = (origin: string, items: { name: string; path: string }[]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: item.name,
    item: origin + item.path,
  })),
});

export const organization = (origin: string, site: SiteSettings) => {
  // WhatsApp 是聊天入口，不算公司主页
  const profiles = SOCIALS.filter(({ key }) => key !== 'whatsapp' && site[key]).map(({ key }) => site[key]);
  return {
    '@type': 'Organization',
    name: site.siteName,
    url: `${origin}/`,
    ...(site.logoKey && { logo: origin + mediaUrl(site.logoKey) }),
    ...(site.phone && { telephone: site.phone }),
    ...(site.email && { email: site.email }),
    ...(site.address && { address: site.address }),
    ...(profiles.length > 0 && { sameAs: profiles }),
  };
};

/** 转成可以安全放进 <script> 的 JSON，防止内容里的 </script> 提前结束标签。 */
export const jsonLd = (nodes: object[]) =>
  JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(/</g, '\\u003c');
