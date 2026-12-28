# 企业站

Astro + Cloudflare Workers，数据库 D1，图片 R2，后台用账号密码登录。

## 本地开发

```bash
npm install
npm run db:migrate   # 首次运行，或表结构有变化时
npm run dev
```

打开 http://cms.test/admin ，本地默认账号 `admin`，密码 `admin`（只在本地没有管理员时自动创建，线上没有）。忘记密码时运行 `npm run admin:set` 重置。

`cms.test` 由 Valet 转发到 4321 端口，只需设置一次：

```bash
valet proxy cms http://127.0.0.1:4321
```

本地数据（数据库和图片）在 `.cloudflare/state`，删除该目录即清空。

## 修改表结构

改 `src/db/schema.ts`，然后运行 `npm run db:generate` 和 `npm run db:migrate`。

## 上线前必须完成

1. 创建线上 D1，把 ID 填到 `cloudflare.config.ts` 的 `REMOTE_D1_ID`，再运行 `npx cf d1 migrations apply <数据库 ID>`。
2. 在 `cloudflare.config.ts` 填写 `domains` 和 `SITE_URL`。
3. 运行 `npm run admin:set -- <数据库 ID>` 创建线上管理员。
4. 运行 `npm run deploy`。
5. 建议开启留言的人机验证：在 Cloudflare 控制台的 Turnstile 里新建站点，把站点密钥填到 `cloudflare.config.ts` 的 `TURNSTILE_SITE_KEY`；把 `TURNSTILE_SECRET=密钥` 写进项目根目录的 `.secrets` 文件（已被 Git 忽略），再运行 `npm run deploy -- --secrets-file .secrets`。
6. 在 Google Search Console、必应或百度站长平台提交 `https://你的域名/sitemap.xml`。

## 登录安全

- 15 分钟内，同一 IP 最多尝试 5 次，同一账号最多 30 次。
- 登录有效期 7 天；修改账号或密码后，所有设备都要重新登录。
- 密码用 scrypt 加密，一次登录会用掉几十毫秒 CPU，超过 Workers 免费版每次请求 10 毫秒的额度，建议线上使用付费版。

## 编辑器授权

正文编辑器是 TinyMCE，自托管，按 GPL 2 或更高版本使用（`src/scripts/editor.ts` 里的 `license_key: 'gpl'`）。给自己的网站用没有问题；如果要把这套后台闭源出售，需要先购买 TinyMCE 商业授权。

## 前台语言

每个站点只用一种语言，在 `cloudflare.config.ts` 的 `SITE_LANG` 里设置（`en` 或 `zh`，默认 `en`）。界面文字在 `src/i18n/`，加语言时照着 `en.ts` 新建一个文件，再到 `index.ts` 登记。后台固定为中文。
