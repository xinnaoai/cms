import { env } from 'cloudflare:workers';
import type { APIRoute } from 'astro';
import { detectImage, MAX_IMAGE_BYTES, mediaUrl, newMediaKey, smallKey } from '@/lib/media';

const fail = (error: string, status: number) => Response.json({ error }, { status });

export const POST: APIRoute = async ({ request }) => {
  // 先看声明的大小，避免把超大请求读进内存；大图和小图各不超过 10 MB，留 1 MB 给表单本身
  if (Number(request.headers.get('Content-Length')) > 2 * MAX_IMAGE_BYTES + 1024 * 1024) {
    return fail('图片不能超过 10 MB', 413);
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File) || file.size === 0) return fail('没有收到图片', 400);
  if (file.size > MAX_IMAGE_BYTES) return fail('图片不能超过 10 MB', 413);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const image = detectImage(bytes);
  if (!image) return fail('只支持 JPG、PNG、WebP、GIF、AVIF 图片', 415);

  const key = newMediaKey(image.ext);
  // 小图由浏览器一起生成；没有或不合格就不存，前台会改用大图
  const small = form?.get('small');
  if (small instanceof File && small.size > 0 && small.size < file.size) {
    const smallBytes = new Uint8Array(await small.arrayBuffer());
    const type = detectImage(smallBytes)?.type;
    if (type) await env.MEDIA.put(smallKey(key), smallBytes, { httpMetadata: { contentType: type } });
  }
  // 记下原文件名，图片库里显示和搜索用；元数据只能放 ASCII，所以编码
  const name = encodeURIComponent([...file.name].slice(0, 100).join(''));
  await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: image.type }, customMetadata: { name } });
  return Response.json({ key, url: mediaUrl(key) }, { status: 201 });
};
