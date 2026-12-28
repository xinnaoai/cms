import { env } from 'cloudflare:workers';
import { en, type Messages } from './en';
import { zh } from './zh';

const languages: Record<string, Messages> = { en, zh };

/** 前台文字。每个站点只用一种语言，由 cloudflare.config.ts 的 SITE_LANG 决定；后台固定中文。 */
export const t = languages[env.SITE_LANG as string] ?? en;
