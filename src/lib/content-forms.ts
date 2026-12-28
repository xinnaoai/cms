import type { pages, posts } from '@/db';
import { field, intField, statusField } from './admin';
import { findCategoryId } from './categories';
import { cleanHtml } from './html';
import { isMediaKey } from './media';
import { BUILTIN_PAGES } from './site';

// 编辑页保存和预览都用这里读取表单，保证预览和保存后的结果一致

export const MAX_IMAGES = 20;

export const mediaField = (form: FormData, name: string) => {
  const key = field(form, name);
  return isMediaKey(key) ? key : null;
};
const contentField = (form: FormData) => cleanHtml(field(form, 'content', 500_000));

export async function readProduct(form: FormData) {
  const alts = form.getAll('imageAlt');
  const images = form
    .getAll('imageKey')
    .map((key, i) => ({ key: String(key), alt: String(alts[i] ?? '').trim().slice(0, 200) }))
    .filter((image) => isMediaKey(image.key))
    .slice(0, MAX_IMAGES);
  const input = {
    name: field(form, 'name'),
    slug: field(form, 'slug', 100),
    model: field(form, 'model', 100),
    summary: field(form, 'summary', 500),
    content: contentField(form),
    categoryId: await findCategoryId(intField(form, 'categoryId'), 'product'),
    status: statusField(form),
    sort: intField(form, 'sort'),
    seoTitle: field(form, 'seoTitle'),
    seoDescription: field(form, 'seoDescription', 500),
  };
  return { input, images };
}

export async function readPost(form: FormData, existing?: typeof posts.$inferSelect) {
  const status = statusField(form);
  return {
    title: field(form, 'title'),
    slug: field(form, 'slug', 100),
    summary: field(form, 'summary', 500),
    content: contentField(form),
    coverKey: mediaField(form, 'cover'),
    categoryId: await findCategoryId(intField(form, 'categoryId'), 'post'),
    status,
    seoTitle: field(form, 'seoTitle'),
    seoDescription: field(form, 'seoDescription', 500),
    publishedAt: existing?.publishedAt ?? (status === 'published' ? new Date() : null),
  };
}

export function readPage(form: FormData, existing?: typeof pages.$inferSelect) {
  const builtin = existing !== undefined && BUILTIN_PAGES.includes(existing.slug);
  return {
    title: field(form, 'title'),
    slug: builtin ? existing.slug : field(form, 'slug', 100),
    summary: field(form, 'summary', 500),
    content: contentField(form),
    imageKey: mediaField(form, 'image'),
    status: builtin ? ('published' as const) : statusField(form),
    inNav: form.get('inNav') === 'on',
    sort: intField(form, 'sort'),
  };
}
