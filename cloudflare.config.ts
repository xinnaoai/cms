import { bindings, defineConfig } from 'cf/config';

// 仅用于本地模拟数据库，与 package.json 里 db:migrate 的 ID 保持一致
const LOCAL_D1_ID = '00000000-0000-4000-8000-000000000001';
// 首次部署并创建线上数据库后填写；为空时由 cf deploy 自动创建
const REMOTE_D1_ID: string | undefined = undefined;

// 正式网址，例如 'https://www.example.com'，用于搜索引擎和分享链接。为空时用访问时的网址
const SITE_URL = '';
// 前台语言：en 或 zh，文字在 src/i18n。后台固定中文
const SITE_LANG = 'en';
// Turnstile 人机验证的站点密钥。为空时不启用，留言只靠频率限制和陷阱字段防垃圾。
// 填写后还要在部署时提供 TURNSTILE_SECRET，见 README
const TURNSTILE_SITE_KEY = '';

export default defineConfig(({ mode }) => ({
  worker: {
    name: 'cms',
    compatibilityDate: '2026-09-23',
    compatibilityFlags: ['nodejs_compat'],
    // 只通过正式域名访问，不开放默认域名和预览地址
    workersDev: false,
    previewUrls: false,
    // 上线时填写正式域名，例如 domains: ['www.example.com']
    env: {
      DB: bindings.d1({ name: 'cms-db', id: mode === 'development' ? LOCAL_D1_ID : REMOTE_D1_ID }),
      MEDIA: bindings.r2({ name: 'cms-media' }),
      SITE_URL: bindings.text(SITE_URL),
      SITE_LANG: bindings.text(SITE_LANG),
      TURNSTILE_SITE_KEY: bindings.text(TURNSTILE_SITE_KEY),
      ...(TURNSTILE_SITE_KEY ? { TURNSTILE_SECRET: bindings.secret() } : {}),
    },
  },
}));
