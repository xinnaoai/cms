import type { APIRoute } from 'astro';
import { parsePage } from '@/lib/admin';
import { mediaUrl, smallUrl } from '@/lib/media';
import { listMedia } from '@/lib/media-library';

const SIZE = 30;

/** 编辑页里「从图片库选择」弹窗的数据 */
export const GET: APIRoute = async ({ url }) => {
  const page = parsePage(url.searchParams.get('page'));
  const items = await listMedia((url.searchParams.get('q') ?? '').slice(0, 100));
  return Response.json({
    items: items.slice((page - 1) * SIZE, page * SIZE).map(({ key, name, uses }) => ({
      key, url: mediaUrl(key), small: smallUrl(key), title: name || uses[0]?.label || '未命名图片',
    })),
    more: items.length > page * SIZE,
  });
};
