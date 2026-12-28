import { env } from 'cloudflare:workers';
import type { APIRoute } from 'astro';
import { isMediaKey } from '@/lib/media';

export const GET: APIRoute = async ({ params, request }) => {
  const key = params.key ?? '';
  if (!isMediaKey(key)) return new Response('Not found', { status: 404 });

  const object = await env.MEDIA.get(key, { onlyIf: request.headers });
  if (!object) return new Response('Not found', { status: 404 });

  const headers = new Headers({
    'Content-Type': object.httpMetadata?.contentType ?? 'application/octet-stream',
    // 每次上传都是新文件名，内容不会变，可以长期缓存
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    ETag: object.httpEtag,
  });
  if (!('body' in object)) return new Response(null, { status: 304, headers });
  return new Response(object.body as ReadableStream, { headers });
};
