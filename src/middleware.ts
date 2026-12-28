import { defineMiddleware } from 'astro:middleware';
import { currentAdmin } from '@/lib/auth';

export const onRequest = defineMiddleware(async (context, next) => {
  // 用匹配到的路由判断，而不是用网址字符串，避免编码过的网址绕过检查
  const route = context.routePattern;
  if (!/^\/admin(\/|$)/.test(route)) return next();

  const admin = await currentAdmin(context.cookies);
  let response: Response;
  if (admin || route === '/admin/login') {
    context.locals.admin = admin ?? undefined;
    response = await next();
  } else if (route.startsWith('/admin/api/')) {
    response = Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });
  } else if (context.request.method === 'GET') {
    const target = context.url.pathname + context.url.search;
    response = context.redirect(`/admin/login?next=${encodeURIComponent(target)}`);
  } else {
    // 保存时会话过期：不跳转，让用户能退回去，不丢失已填的内容
    response = new Response('登录已过期，内容没有保存。请在新标签页登录后台，再返回上一页重新保存。', {
      status: 401,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  response.headers.set('Cache-Control', 'private, no-store');
  response.headers.set('X-Robots-Tag', 'noindex');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'same-origin');
  return response;
});
