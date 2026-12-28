import { env } from 'cloudflare:workers';
import { eq, isNotNull, sql } from 'drizzle-orm';
import { categories, db, pages, posts, productImages, products, settings } from '@/db';
import { findMediaKeys, isMediaKey, smallKey } from './media';

export interface MediaItem {
  key: string;
  /** 上传时的文件名，早期上传的图片没有记录 */
  name: string;
  size: number;
  uploaded: Date;
  /** 用在哪些内容里，空的就是没在用 */
  uses: { label: string; href: string }[];
}

/** 刚上传的图片可能还在别人没保存的编辑页里，24 小时内不算“未使用”。 */
const NEW_MS = 24 * 60 * 60 * 1000;
export const isUnused = (item: MediaItem) => item.uses.length === 0 && Date.now() - item.uploaded.getTime() > NEW_MS;

/** 查出每张图片用在哪里：单独选的图片、正文里的图片和站点设置。 */
async function mediaUses() {
  const hasImage = (column: typeof posts.content | typeof pages.content | typeof products.content) => sql`instr(${column}, '/media/') > 0`;
  const [gallery, productText, postRows, pageRows, categoryRows, settingRows] = await Promise.all([
    db.select({ id: products.id, title: products.name, text: productImages.key }).from(productImages).innerJoin(products, eq(productImages.productId, products.id)),
    db.select({ id: products.id, title: products.name, text: products.content }).from(products).where(hasImage(products.content)),
    db.select({ id: posts.id, title: posts.title, cover: posts.coverKey, text: posts.content }).from(posts),
    db.select({ id: pages.id, title: pages.title, cover: pages.imageKey, text: pages.content }).from(pages),
    db.select({ id: categories.id, type: categories.type, title: categories.name, text: categories.imageKey }).from(categories).where(isNotNull(categories.imageKey)),
    db.select().from(settings),
  ]);
  const uses = new Map<string, MediaItem['uses']>();
  const add = (text: string, label: string, href: string) => {
    for (const key of findMediaKeys(text)) {
      const list = uses.get(key) ?? [];
      if (!list.some((use) => use.href === href)) uses.set(key, [...list, { label, href }]);
    }
  };
  for (const row of [...gallery, ...productText]) add(row.text, `产品：${row.title}`, `/admin/products/${row.id}`);
  for (const row of postRows) add(`${row.cover} ${row.text}`, `文章：${row.title}`, `/admin/posts/${row.id}`);
  for (const row of pageRows) add(`${row.cover} ${row.text}`, `单页：${row.title}`, `/admin/pages/${row.id}`);
  for (const row of categoryRows) {
    add(row.text!, `分类：${row.title}`, `/admin/${row.type === 'product' ? 'product-categories' : 'categories'}/${row.id}`);
  }
  for (const row of settingRows) add(row.value, '站点设置', '/admin/settings');
  return uses;
}

/** 列出全部图片，新上传的在前。直接读存储桶，不另外建表，所以不会和实际文件对不上。 */
export async function listMedia(q = ''): Promise<MediaItem[]> {
  const objects: R2Object[] = [];
  const readBucket = async () => {
    let cursor: string | undefined;
    do {
      // 图片的文件名以年份开头；小图都在 small/ 下，不会列出来
      const page = await env.MEDIA.list({ prefix: '2', cursor, include: ['customMetadata'] });
      objects.push(...page.objects);
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
  };
  const [uses] = await Promise.all([mediaUses(), readBucket()]);
  const word = q.trim().toLowerCase();
  return objects
    .filter((object) => isMediaKey(object.key))
    .map((object) => ({
      key: object.key,
      name: decodeName(object.customMetadata?.name),
      size: object.size,
      uploaded: object.uploaded,
      uses: uses.get(object.key) ?? [],
    }))
    .filter((item) => !word || [item.name, ...item.uses.map((use) => use.label)].some((text) => text.toLowerCase().includes(word)))
    .sort((a, b) => b.uploaded.getTime() - a.uploaded.getTime() || a.key.localeCompare(b.key));
}

/** 删除没在用的图片（连同小图），正在使用的跳过。返回是否有跳过的。 */
export async function deleteMedia(keys: string[]) {
  const uses = await mediaUses();
  const free = keys.filter((key) => isMediaKey(key) && !uses.has(key));
  if (free.length > 0) await env.MEDIA.delete(free.flatMap((key) => [key, smallKey(key)]));
  return free.length < keys.length;
}

function decodeName(name = '') {
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}
