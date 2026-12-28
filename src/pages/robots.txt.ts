import type { APIRoute } from 'astro';
import { siteOrigin } from '@/lib/seo';

export const GET: APIRoute = ({ url }) =>
  new Response(`User-agent: *\nDisallow: /admin\n\nSitemap: ${siteOrigin(url)}/sitemap.xml\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
