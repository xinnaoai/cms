import { and, asc, eq } from 'drizzle-orm';
import { categories, db, posts, products } from '@/db';

export type CategoryType = 'post' | 'product';

export const listCategories = (type: CategoryType) =>
  db.select().from(categories).where(eq(categories.type, type)).orderBy(asc(categories.sort), asc(categories.id));

/** 确认分类存在且类型正确，防止把文章挂到产品分类下。 */
export async function findCategoryId(id: number, type: CategoryType) {
  if (!id) return null;
  const [row] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.id, id), eq(categories.type, type)));
  return row?.id ?? null;
}

/** 分类和内容共用 /products/xxx、/posts/xxx 这类网址，保存时要互相检查，避免重名。 */
export const slugUsedByCategory = (type: CategoryType) => async (slug: string) =>
  (await db.$count(categories, and(eq(categories.type, type), eq(categories.slug, slug)))) > 0;

export const slugUsedByContent = (type: CategoryType) => async (slug: string) => {
  const table = type === 'post' ? posts : products;
  return (await db.$count(table, eq(table.slug, slug))) > 0;
};
