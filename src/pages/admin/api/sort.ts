import { asc, desc, sql } from 'drizzle-orm';
import type { APIRoute } from 'astro';
import { categories, db, pages, products } from '@/db';
import { listCategories } from '@/lib/categories';

// 每个列表的读取顺序要和后台、前台显示的顺序一致
const LISTS = {
  products: { table: products, rows: () => db.select({ id: products.id }).from(products).orderBy(asc(products.sort), desc(products.id)) },
  pages: { table: pages, rows: () => db.select({ id: pages.id }).from(pages).orderBy(asc(pages.sort), asc(pages.id)) },
  'product-categories': { table: categories, rows: () => listCategories('product') },
  categories: { table: categories, rows: () => listCategories('post') },
};

export const POST: APIRoute = async ({ request }) => {
  const input = (await request.json().catch(() => null)) as { list?: unknown; ids?: unknown } | null;
  const name = String(input?.list);
  if (!Object.hasOwn(LISTS, name) || !Array.isArray(input?.ids)) return Response.json({ error: '参数不正确' }, { status: 400 });
  const { table, rows } = LISTS[name as keyof typeof LISTS];

  // 页面上可能只是筛选后的一部分或其中一页：只在这些行原来占的位置之间调换，其他行不动
  const all = (await rows()).map((row) => row.id);
  const existing = new Set(all);
  const moved = [...new Set<unknown>(input.ids)].filter((id): id is number => existing.has(id as number));
  const slots = new Set(moved);
  let next = 0;
  const ids = JSON.stringify(all.map((id) => (slots.has(id) ? moved[next++] : id)));

  // 重新编号为 10、20、30…，只写有变化的行；不算内容修改，所以不更新“更新时间”
  const position = sql`(j."key" + 1) * 10`;
  await db.run(sql`update ${table} set sort = ${position} from json_each(${ids}) j where ${table.id} = j.value and ${table.sort} <> ${position}`);
  return new Response(null, { status: 204 });
};
