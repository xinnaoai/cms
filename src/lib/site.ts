import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { categories, db, pages, posts, productImages, products, settings } from '@/db';
import { t } from '@/i18n';
import { DEFAULT_BRAND } from './appearance';

const DEFAULTS = {
  siteName: '',
  logoKey: '',
  tagline: '',
  intro: '',
  heroKey: '',
  phone: '',
  email: '',
  address: '',
  hours: '',
  // 以下在「外观」里设置
  brandColor: DEFAULT_BRAND,
  font: 'modern',
  homeSections: '',
  linkedin: '',
  facebook: '',
  youtube: '',
  instagram: '',
  x: '',
  tiktok: '',
  whatsapp: '',
};
export type SiteSettings = typeof DEFAULTS;

export async function getSettings(): Promise<SiteSettings> {
  const rows = await db.select().from(settings);
  const stored = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  return { ...DEFAULTS, ...stored };
}

export async function saveSettings(values: Partial<SiteSettings>) {
  const [first, ...rest] = Object.entries(values).map(([key, value]) =>
    db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } }),
  );
  await db.batch([first, ...rest]);
}

export const LIST_SIZE = 12;

/** 前台产品列表，只含已发布的。 */
export const listProducts = (options: { categoryId?: number; limit?: number; offset?: number } = {}) =>
  db
    .select({
      name: products.name,
      slug: products.slug,
      model: products.model,
      // 取排序最靠前的一张作为主图
      image: sql<string | null>`(select "key" from ${productImages} pi where pi.product_id = products.id order by pi.sort limit 1)`.as('image_key'),
    })
    .from(products)
    .where(publishedProducts(options.categoryId))
    .orderBy(asc(products.sort), desc(products.id))
    .limit(options.limit ?? LIST_SIZE)
    .offset(options.offset ?? 0);

export const publishedProducts = (categoryId?: number) =>
  and(eq(products.status, 'published'), categoryId ? eq(products.categoryId, categoryId) : undefined);

/** 前台文章列表，只含已发布的，新的在前。 */
export const listPosts = (options: { categoryId?: number; limit?: number; offset?: number } = {}) =>
  db
    .select({
      title: posts.title,
      slug: posts.slug,
      summary: posts.summary,
      coverKey: posts.coverKey,
      publishedAt: posts.publishedAt,
    })
    .from(posts)
    .where(publishedPosts(options.categoryId))
    .orderBy(desc(posts.publishedAt), desc(posts.id))
    .limit(options.limit ?? LIST_SIZE)
    .offset(options.offset ?? 0);

export const publishedPosts = (categoryId?: number) =>
  and(eq(posts.status, 'published'), categoryId ? eq(posts.categoryId, categoryId) : undefined);

/** 只返回含有已发布内容的分类，避免访客点进空分类。 */
export const publicCategories = (type: 'post' | 'product') => {
  const table = type === 'post' ? posts : products;
  return db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      description: categories.description,
      imageKey: categories.imageKey,
    })
    .from(categories)
    .where(
      and(
        eq(categories.type, type),
        sql`exists (select 1 from ${table} t where t.category_id = categories.id and t.status = 'published')`,
      ),
    )
    .orderBy(asc(categories.sort), asc(categories.id));
};

/** 网站自带的单页：内容可以改，但不能删除、改地址或设为草稿。 */
export const BUILTIN_PAGES = ['about', 'contact'];

/** 要显示在导航里的单页。 */
export const navPages = () =>
  db
    .select({ title: pages.title, slug: pages.slug })
    .from(pages)
    .where(and(eq(pages.status, 'published'), eq(pages.inNav, true)))
    .orderBy(asc(pages.sort), asc(pages.id));

export const formatDay = (date: Date | null) =>
  date?.toLocaleDateString(t.ogLocale.replace('_', '-'), { timeZone: 'Asia/Shanghai', year: 'numeric', month: 'long', day: 'numeric' }) ?? '';
