import { env } from 'cloudflare:workers';
import type { APIRoute } from 'astro';
import { detectImage, MAX_IMAGE_BYTES, mediaUrl, newMediaKey } from '@/lib/media';

const fail = (error: string, status: number) => Response.json({ error }, { status });

export const POST: APIRoute = async ({ request }) => {
  // 先看声明的大小，避免把超大请求读进内存；留 1 MB 给表单本身的开销
  if (Number(request.headers.get('Content-Length')) > MAX_IMAGE_BYTES + 1024 * 1024) {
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
  await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: image.type } });
  return Response.json({ key, url: mediaUrl(key) }, { status: 201 });
};
