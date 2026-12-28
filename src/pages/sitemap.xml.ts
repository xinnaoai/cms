import type { APIRoute } from 'astro';
import { desc, eq } from 'drizzle-orm';
import { db, pages, posts, products } from '@/db';
import { siteOrigin } from '@/lib/seo';
import { publicCategories, publishedPosts, publishedProducts } from '@/lib/site';

// 单个站点地图最多 50000 条，产品和文章各留 20000，单页留 5000
const LIMIT = 20_000;

const escapeXml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const GET: APIRoute = async ({ url }) => {
  const origin = siteOrigin(url);
  const [productRows, postRows, pageRows, productCategories, postCategories] = await Promise.all([
    db.select({ slug: products.slug, updatedAt: products.updatedAt }).from(products).where(publishedProducts()).orderBy(desc(products.id)).limit(LIMIT),
    db.select({ slug: posts.slug, updatedAt: posts.updatedAt }).from(posts).where(publishedPosts()).orderBy(desc(posts.id)).limit(LIMIT),
    db.select({ slug: pages.slug, updatedAt: pages.updatedAt }).from(pages).where(eq(pages.status, 'published')).orderBy(desc(pages.id)).limit(5000),
    publicCategories('product'),
    publicCategories('post'),
  ]);
  const entries: { path: string; updatedAt?: Date }[] = [
    ...['/', '/products', '/posts'].map((path) => ({ path })),
    ...productCategories.map((c) => ({ path: `/products/${c.slug}` })),
    ...postCategories.map((c) => ({ path: `/posts/${c.slug}` })),
    ...pageRows.map((row) => ({ path: `/${row.slug}`, updatedAt: row.updatedAt })),
    ...productRows.map((row) => ({ path: `/products/${row.slug}`, updatedAt: row.updatedAt })),
    ...postRows.map((row) => ({ path: `/posts/${row.slug}`, updatedAt: row.updatedAt })),
  ];
  const body = entries
    .map(({ path, updatedAt }) => {
      const lastmod = updatedAt ? `<lastmod>${updatedAt.toISOString()}</lastmod>` : '';
      return `<url><loc>${escapeXml(origin + path)}</loc>${lastmod}</url>`;
    })
    .join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
