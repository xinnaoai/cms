# 企业站 CMS

面向外贸企业的网站程序：访客看到的前台默认英文，管理员使用的后台是中文。产品、文章、单页、留言和外观都在后台管理，部署在 Cloudflare Workers 上。

- [给 AI 和新开发者的说明](#给-ai-和新开发者的说明)
- [技术组成](#技术组成)
- [目录和文件](#目录和文件)
- [请求流程](#请求流程)
- [数据表](#数据表)
- [关键机制](#关键机制)
- [开发约定](#开发约定)
- [常见改动怎么做](#常见改动怎么做)
- [本地开发](#本地开发)
- [修改表结构](#修改表结构)
- [上线前必须完成](#上线前必须完成)
- [登录安全](#登录安全)
- [编辑器授权](#编辑器授权)
- [前台语言](#前台语言)
- [前台功能](#前台功能)
- [后台功能](#后台功能)
- [暂不支持](#暂不支持)

## 给 AI 和新开发者的说明

先读这一节，再改代码。

- **这是什么**：一个服务器端渲染的 Astro 网站，前台和后台在同一个项目里，一起部署成一个 Cloudflare Worker。没有单独的后端，也没有 React、Vue 等前端框架；浏览器里的交互是 `src/scripts/` 下的原生 TypeScript。
- **内容在哪里**：产品、文章、单页、设置都在 D1 数据库，图片在 R2。Git 仓库只有程序，新克隆的项目除了关于我们和联系我们两个空页面，没有其他内容。
- **语言**：前台文字来自 `src/i18n/`，默认英文；后台文字直接写中文；代码注释用中文。
- **改完必须运行**：`npm run check`（类型检查，应为 0 错误）和 `npm run build`。项目没有自动化测试，还要在浏览器里实际操作一遍改过的功能。

不能违反的规则：

1. 界面、状态色和插图都不用绿色，默认品牌色是蓝色 `#1a56a8`。
2. 所有删除都要弹窗输入 `delete` 确认。删除按钮只放在列表页，不放在编辑页。
3. 前台只能显示 `status = 'published'` 的内容。
4. 编辑器内容写入数据库前必须经过 `cleanHtml()`。
5. 需要登录的页面和接口都放在 `src/pages/admin/` 下，由 `src/middleware.ts` 统一检查登录。
6. 不提交 `.secrets`、`.env*`、`.cloudflare/`（本地数据库和图片）。
7. 已经提交的 `migrations/` 文件不要修改，表结构有变化就生成新的。
8. 功能有变化时，同步更新这份 README。

## 技术组成

| 部分 | 使用 | 说明 |
|---|---|---|
| 网站框架 | Astro 7、TypeScript | `output: 'server'`，每次请求都实时渲染 |
| 样式 | Tailwind CSS 4 | 没有 `tailwind.config`，颜色等变量写在 CSS 的 `@theme` 里 |
| 运行环境 | Cloudflare Workers | 通过 `@astrojs/cloudflare`，配置在 `cloudflare.config.ts` |
| 数据库 | Cloudflare D1（SQLite） | 用 Drizzle ORM 读写 |
| 图片存储 | Cloudflare R2 | 由 `/media/...` 路由读取 |
| 编辑器 | TinyMCE 8 | 自托管，中文界面 |
| HTML 过滤 | sanitize-html | 白名单方式 |
| 命令行 | `cf`、`drizzle-kit` | 数据库、类型生成和部署；生成迁移文件 |

`cloudflare.config.ts` 里的绑定，代码用 `import { env } from 'cloudflare:workers'` 读取：

| 名称 | 类型 | 用途 |
|---|---|---|
| `DB` | D1 | 数据库。一般不直接用，从 `@/db` 导入 `db` |
| `MEDIA` | R2 | 图片 |
| `SITE_URL` | 文本 | 正式网址，用于规范网址、站点地图和分享链接。为空时用访问时的网址 |
| `SITE_LANG` | 文本 | 前台语言，`en` 或 `zh` |
| `TURNSTILE_SITE_KEY` | 文本 | 人机验证的站点密钥，为空时不启用 |
| `TURNSTILE_SECRET` | 密钥 | 人机验证的私密密钥，只有启用时才需要 |

## 目录和文件

`@/` 指向 `src/`。

```text
cloudflare.config.ts      Workers 配置：数据库、图片、网址、语言、人机验证
astro.config.mjs          Astro 配置：端口 4321、允许 cms.test 访问
migrations/               数据库变更记录，由 drizzle-kit 生成
scripts/set-admin.ts      命令行创建管理员或重置密码

src/
  middleware.ts           后台登录检查和安全响应头
  db/schema.ts            全部数据表
  db/index.ts             导出 db 和所有表
  i18n/                   en.ts、zh.ts 是前台文字，index.ts 按 SITE_LANG 选择并导出 t

  layouts/
    Site.astro            前台框架：<head>、SEO 标签、导航、页脚、预览提示条
    Admin.astro           后台框架：左侧菜单、删除确认弹窗、图片库弹窗

  lib/
    admin.ts              后台表单工具：field、intField、parseId、makeSlug、saveWithSlug、分页、日期
    content-forms.ts      读取产品、文章、单页表单，保存和预览共用
    categories.ts         分类查询，检查网址标识是否重名
    site.ts               前台查询：设置、已发布的产品和文章、分类、导航
    auth.ts               会话、Cookie、尝试次数限制
    password.ts           密码加密、验证和格式检查
    html.ts               cleanHtml()，过滤正文 HTML
    media.ts              图片地址、文件名规则、识别图片类型
    media-library.ts      图片库：列出图片、查找用在哪里、删除
    appearance.ts         品牌色、字体、社交链接、首页板块
    seo.ts                页面描述、规范网址、结构化数据
    turnstile.ts          人机验证

  components/             后台组件
    SaveBar               固定在底部的保存和预览按钮
    PublishPanel          状态、分类、网址标识
    SeoPanel              搜索引擎标题和描述
    RichEditor            正文编辑器
    ImagePicker/ImageItem 编辑页里的图片选择框和其中的单张图片
    ImageUpload           图片库页面的上传区
    MediaDialog           从图片库选择图片的弹窗
    ListFilter            列表的搜索和筛选
    RowActions            列表每行的编辑、复制、删除按钮
    StatusSwitch          列表里的发布开关
    StatusBadge           只显示状态的标签
    SortHandle/SortHint   拖动手柄和提示
    Notice                页面顶部的成功或错误提示
    Pager                 分页，前台和后台共用
  components/site/        前台组件：产品、文章、单页、联系页、留言表单

  scripts/                只在浏览器里运行
    forms.ts              所有后台页面：删除确认、未保存提醒、Ctrl/⌘ + S、返回列表位置
    confirm-delete.ts     输入 delete 的确认弹窗
    sortable.ts           列表拖动排序
    image-picker.ts       编辑页图片选择框
    drop-images.ts        点击、拖放、粘贴三种添加方式
    media-dialog.ts       图片库弹窗
    upload.ts             压缩并上传图片
    compress.ts           浏览器内图片压缩
    editor.ts             TinyMCE 设置

  styles/
    site.css              前台样式
    admin.css             后台样式：.btn .input .panel .label .hint .table
    rich.css              正文样式，前台和编辑器共用

  pages/                  文件路径就是网址
    index.astro           首页
    products/             产品列表；[slug] 可能是产品分类或产品
    posts/                文章列表；[slug] 可能是文章分类或文章
    [slug].astro          单页，包括 /about
    contact.astro         联系我们和留言提交
    media/[...key].ts     从 R2 读取图片
    sitemap.xml.ts        站点地图
    robots.txt.ts         robots.txt
    404.astro             找不到页面
    admin/                后台
      index.astro         概览
      products/ posts/ pages/ product-categories/ categories/
                          index.astro 是列表，[id].astro 是编辑页（id 为 new 时新建）
      media.astro         图片库
      inquiries.astro     留言
      settings.astro      站点设置
      appearance.astro    外观
      account.astro       账号
      login.astro logout.ts
      preview/[type].astro  预览，type 是 product、post 或 page
      api/upload.ts       上传图片
      api/media.ts        图片库弹窗的数据
      api/sort.ts         保存拖动后的顺序
```

## 请求流程

**访客打开前台页面**：页面文件查询数据库（只查已发布的内容）→ 交给 `components/site/` 里的组件 → 套用 `Site.astro` → 返回 HTML。

**管理员打开后台页面**：`middleware.ts` 检查登录，没有登录就跳到 `/admin/login` → 页面查询数据库 → 套用 `Admin.astro`。

**管理员保存内容**：编辑页的表单提交到自己的地址 → `content-forms.ts` 读取并过滤 → `saveWithSlug()` 写入数据库 → 303 跳转并带上 `?done=saved` → 显示「已保存」。出错时返回 422，保留已填的内容。

后台编辑页地址收到的 POST，用 `intent` 字段区分：

| `intent` | 作用 | 来自 |
|---|---|---|
| 没有 | 保存 | 编辑页表单 |
| `delete` | 删除，然后回到列表原来的位置 | 列表的删除按钮 |
| `publish`、`unpublish` | 切换发布状态，返回 204（仅产品、文章、单页） | 列表的发布开关 |

后台接口，都要登录，没有登录时返回 401：

| 接口 | 请求 | 返回 |
|---|---|---|
| `POST /admin/api/upload` | 表单：`file` 必填，`small` 是可选的小图 | 201，`{ key, url }` |
| `GET /admin/api/media?q=&page=` | 搜索词和页码，每页 30 张 | `{ items: [{ key, url, small, title }], more }` |
| `POST /admin/api/sort` | JSON：`{ list, ids }`，`list` 是 `products`、`pages`、`product-categories` 或 `categories` | 204 |
| `POST /admin/preview/{product,post,page}` | 编辑页的表单 | 预览页面，不写入数据库 |

出错时，前三个接口返回 `{ error: "原因" }`。

## 数据表

定义在 `src/db/schema.ts`。时间存为秒级时间戳，`status` 是 `draft` 或 `published`，`sort` 越小越靠前。

| 表 | 内容 | 要点 |
|---|---|---|
| `products` | 产品 | `slug` 唯一。列表顺序是 `sort` 升序，再按 `id` 降序 |
| `product_images` | 产品图片 | `sort` 最小的是主图。产品删除时一起删除 |
| `posts` | 文章 | `published_at` 是第一次发布的时间，之后不变。前台按它倒序 |
| `pages` | 单页 | `in_nav` 决定是否进入导航，`sort` 决定顺序 |
| `categories` | 分类 | 产品分类和文章分类共用，用 `type`（`product`、`post`）区分。同一类型内 `slug` 唯一 |
| `settings` | 站点设置和外观 | 一项一行（`key`、`value`）。默认值在 `src/lib/site.ts` 的 `DEFAULTS` |
| `inquiries` | 客户留言 | 产品删除后留言保留，`product_id` 变为空 |
| `admins` | 管理员 | 只存密码的 scrypt 结果 |
| `sessions` | 登录会话 | 只存令牌的 SHA-256 |
| `login_attempts` | 次数限制 | 登录、修改账号和留言共用 |

- 产品和文章用 `category_id` 关联分类，删除分类后变为空（未分类）。
- 图片字段（`image_key`、`cover_key`、`product_images.key`、设置里的 `logoKey` 和 `heroKey`）存的是图片文件名，不是完整网址，显示时用 `mediaUrl()` 或 `smallUrl()` 转换。正文 HTML 里则是 `/media/...` 地址。

## 关键机制

### 网址标识

- 产品和产品分类共用 `/products/xxx`，文章和文章分类共用 `/posts/xxx`，所以保存时要互相检查重名，见 `slugUsedByCategory` 和 `slugUsedByContent`。
- 手动填写的标识重复时，提示用户修改；自动生成的重复时，加随机后缀。
- 单页直接用 `/xxx`，不能和网站已有的路径重名，保留名单是 `src/pages/admin/pages/[id].astro` 里的 `RESERVED`。
- 修改标识后，旧网址直接失效，不会跳转。

### 图片

1. 浏览器压缩（`compress.ts`）：大图最宽 2000 像素，小图最宽 800 像素。
2. 上传到 `/admin/api/upload`，服务器按文件头检查类型，不接受 SVG。
3. 大图存为 `年/月/uuid.扩展名`，小图存为 `small/` 加同样的文件名，原文件名记在 R2 的元数据里。
4. 前台用 `srcset` 按屏幕大小选图。没有小图时，小图地址返回大图。
5. 图片库直接读取 R2，没有对应的数据表。是否在用，由 `media-library.ts` 查找所有图片字段和正文得出。**新增存放图片的字段时，必须同时加到 `mediaUses()`**，否则正在使用的图片会被当成未使用而删掉。

### 拖动排序

`api/sort.ts` 只在提交的那几行原来占的位置之间调换，所以在筛选结果或某一页里拖动，不影响其他内容。保存后整个列表重新编号为 10、20、30…。`LISTS` 里的读取顺序必须和列表页一致。

### 登录和安全

- 会话 Cookie 有效期 7 天，线上名称带 `__Host-` 前缀，只能通过 HTTPS 使用。
- 次数限制用一条 SQL 完成计数和判断，同时发来的大量请求也绕不过去。
- 跨站表单提交由 Astro 的 `checkOrigin` 拦截。
- 后台响应都带 `no-store`、`noindex` 和禁止嵌入的响应头。
- 本地没有管理员时自动创建 `admin` / `admin`，这段代码由 `import.meta.env.DEV` 控制，线上构建不包含，不要去掉这个判断。

### 外观

品牌色和字体由 `themeStyle()` 写成 `<html>` 上的 CSS 变量，其他颜色在 `site.css` 里由品牌色推算。首页板块存成 `products,-posts,categories` 这样的文字：按顺序显示，减号表示隐藏。

## 开发约定

- 能在服务器完成的就不写浏览器脚本。表单用普通的 POST 加跳转。
- 读取表单一律用 `field()`、`intField()`，它们会去掉空格并限制长度。
- 前台查询用 `site.ts` 里的函数，例如 `listProducts()`、`publishedProducts()`，避免漏掉发布状态。
- 前台新增的文字要同时加到 `en.ts` 和 `zh.ts`，不要直接写在组件里。
- 数据库、环境变量只能在服务器代码里使用，`src/scripts/` 里不能导入 `@/db`。
- 一次要写多处数据时用 `db.batch()`，要么全部成功，要么全部不变。

容易踩的坑：

- D1 的 `batch` 按列名返回结果，联表查询有同名列时必须用 `.as()` 起别名，否则会互相覆盖。
- D1 的 `LIKE` 模式最长 50 字节，中文很容易超，所以搜索用 `instr()`。
- 类型检查时，浏览器和 Workers 的部分 DOM 类型会冲突。例如 `HTMLSelectElement`、`element.before()` 会报错，改用 `HTMLElement` 和 `insertBefore()`。
- 拖动时不要移动被拖的那一行，只移动旁边的行，否则浏览器会丢失对鼠标的跟踪。
- 数据库 ID `00000000-0000-4000-8000-000000000001` 只用于本地，在 `cloudflare.config.ts`、`package.json` 和 `scripts/set-admin.ts` 里要一致。

## 常见改动怎么做

**给产品加一个字段**（文章和单页类似）

1. 在 `src/db/schema.ts` 的 `products` 里加列，设好默认值。
2. 运行 `npm run db:generate` 和 `npm run db:migrate`。
3. 在 `src/lib/content-forms.ts` 的 `readProduct()` 里读取，保存和预览会一起生效。
4. 在 `src/pages/admin/products/[id].astro` 的初始值和表单里加上。
5. 在 `src/components/site/ProductDetail.astro` 里显示，标签文字加到 `src/i18n/`。

**加一项站点设置**：在 `src/lib/site.ts` 的 `DEFAULTS` 里加默认值 → 在 `settings.astro` 里读取并加输入框 → 在前台通过 `getSettings()` 使用。不需要改表结构。

**加一个后台页面**：在 `src/pages/admin/` 新建文件，套用 `Admin.astro` → 在 `Admin.astro` 的 `nav` 里加菜单。登录检查自动生效。

**加一个前台页面**：如果只是图文内容，在后台新建单页即可。需要特殊功能时，在 `src/pages/` 新建文件，套用 `Site.astro` → 把路径加到单页的 `RESERVED` → 加到 `sitemap.xml.ts`。

**加一种前台语言**：照着 `src/i18n/en.ts` 新建文件，在 `index.ts` 登记，再修改 `cloudflare.config.ts` 的 `SITE_LANG`。

**改前台样子**：颜色、字体、首页板块先看后台「外观」能不能满足；要改布局，改 `src/components/site/` 和 `src/layouts/Site.astro`。

## 本地开发

需要 Node.js 22.23.4 或更高版本。

```bash
git clone https://github.com/xinnaoai/cms.git
cd cms
npm install
npm run db:migrate   # 首次运行，或表结构有变化时
npm run dev
```

打开 http://127.0.0.1:4321/admin ，本地默认账号 `admin`，密码 `admin`（只在本地没有管理员时自动创建，线上没有）。忘记密码时运行 `npm run admin:set` 重置。

想用 `http://cms.test` 访问，可以用 Laravel Valet 转发到 4321 端口，只需设置一次：

```bash
valet proxy cms http://127.0.0.1:4321
```

全部命令：

| 命令 | 作用 |
|---|---|
| `npm run dev` | 启动本地网站，运行期间不要关闭窗口 |
| `npm run check` | 生成 Workers 类型，并检查全部类型 |
| `npm run build` | 构建线上版本 |
| `npm run db:generate` | 按 `schema.ts` 的变化生成迁移文件 |
| `npm run db:migrate` | 把迁移应用到本地数据库 |
| `npm run admin:set` | 创建管理员或重置密码，加 `-- <数据库 ID>` 时操作线上 |
| `npm run deploy` | 部署到 Cloudflare |

常见问题：

- `cms.test` 显示 502：`npm run dev` 没有运行。
- 启动时提示端口被占用：4321 端口已有程序，通常是另一个窗口里的 `npm run dev`。
- 提示缺少数据表：运行 `npm run db:migrate`。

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

## 前台功能

### 页面

| 页面 | 网址 | 内容 |
|---|---|---|
| 首页 | `/` | 主标题、简介、大图，以及产品分类、产品、最新文章三个板块 |
| 产品列表 | `/products` | 全部产品，可按分类切换，每页 12 个 |
| 产品分类 | `/products/分类标识` | 分类标题、描述、图片和该分类的产品 |
| 产品详情 | `/products/产品标识` | 多图切换、型号、简介、详情、询价按钮、电话 |
| 文章列表 | `/posts` | 全部文章，新的在前，可按分类切换，每页 12 篇 |
| 文章分类 | `/posts/分类标识` | 该分类的文章 |
| 文章详情 | `/posts/文章标识` | 封面图、发布日期、正文 |
| 关于我们 | `/about` | 标题、描述、图片、正文 |
| 联系我们 | `/contact` | 联系方式、留言表单、补充内容 |
| 其他单页 | `/页面地址` | 后台新建的页面，例如 `/service` |
| 404 | 不存在的网址 | 返回首页和查看产品的入口 |

- 只显示已发布的内容。没有已发布内容的分类不会出现。
- 顶部和页脚使用同一份导航，后台可以决定哪些单页进入导航以及先后顺序。
- 页脚显示公司名称、电话、邮箱、地址和社交链接。
- 适配手机和电脑。

### 留言询价

- 姓名、邮箱、留言内容必填；公司、国家、WhatsApp / 电话选填。
- 从产品页点 Request a Quote 进入时，会自动带上要咨询的产品。
- 填错时提示原因，并保留已填的内容。
- 防垃圾留言：隐藏的陷阱字段、同一 IP 每 15 分钟最多 5 条，还可以开启 Cloudflare Turnstile 人机验证。

### 搜索引擎优化

- 每页有独立的标题、描述和规范网址，分类和内容都用不带参数的网址。
- 自动生成 `/sitemap.xml` 和 `/robots.txt`，后台页面不允许收录。
- 结构化数据：首页的公司信息和社交主页，文章信息，产品和文章的面包屑。
- 分享到社交平台时显示标题、描述和图片。

## 后台功能

后台地址是 `/admin`，需要登录。

| 菜单 | 用途 |
|---|---|
| 概览 | 未读留言数和最近 5 条留言，文章和产品的总数、最近修改的内容，以及新建入口 |
| 产品分类 | 产品的大分类：标题、图片、描述、网址标识、排序 |
| 产品 | 管理产品，见下方说明 |
| 文章分类 | 文章的分类 |
| 文章 | 管理文章，见下方说明 |
| 单页 | 管理关于我们、联系我们和自建页面 |
| 图片库 | 查看、搜索、上传图片，清理不再使用的图片 |
| 留言 | 查看客户留言，菜单上显示未读数量 |
| 站点设置 | 公司名称、Logo、首页主标题、简介和大图、电话、邮箱、地址、工作时间 |
| 外观 | 品牌色、字体、首页板块、社交链接 |
| 账号 | 修改登录账号和密码 |

### 产品和文章

- **产品**：名称、型号、最多 20 张图片（可排序、填写图片说明）、简介、详情、分类、排序。
- **文章**：标题、摘要、封面图、正文、分类，第一次发布时记录发布日期。
- 都可以存为草稿或发布，并单独设置给搜索引擎看的标题和描述。
- **复制产品**：在列表点「复制」，带入原产品的内容和图片，改好不同的地方再保存。新产品默认是草稿。
- **预览**：编辑时点「预览」，按前台的样子查看当前内容，不用保存，也不用发布。文章和单页也可以预览。
- 列表可以搜索，按分类和状态筛选，直接用开关切换发布和草稿。编辑或删除后，回到原来的筛选条件和页码。

### 排序

产品、产品分类、文章分类和单页，在列表里按住左侧手柄拖动，或选中手柄后按上下方向键，前台按这个顺序显示。新建的内容默认排在最后。要跨页移动时，在编辑页修改排序数字。

### 保存

保存按钮一直固定在屏幕底部，也可以按 Ctrl + S（Mac 是 ⌘ + S）。保存后停在原来的位置，可以接着编辑。
- 网址标识可以自己填，留空时按标题自动生成。产品和产品分类不能重名，文章和文章分类也不能重名。

### 单页

- 可以设置标题、描述、正文、图片、页面地址、是否显示在导航和导航排序。
- 关于我们和联系我们是网站自带的页面，内容可以改，但不能删除、改地址或设为草稿。
- 联系我们页的电话、邮箱等在「站点设置」里修改。

### 正文编辑器

使用 TinyMCE，中文界面，编辑时的样式和前台基本一致。支持标题、字号、颜色、对齐、列表、链接、图片上传、从图片库选图、表格、查找替换、源代码和全屏。保存时会过滤不安全的代码。

### 图片

支持 JPG、PNG、WebP、GIF、AVIF，原图最大 50 MB。上传时在浏览器里自动压缩：大图最宽 2000 像素，另存一张最宽 800 像素的小图，都转成 WebP（Safari 用 JPG），压缩后的图片不含拍摄地点等信息。动图不压缩，不能超过 10 MB。前台按屏幕大小加载合适的一张。程序按文件内容判断类型，不接受 SVG。

添加图片有四种方式：点击选择、把文件拖进来、粘贴截图，或从图片库选用已经上传过的图片。

图片库会显示每张图片用在哪里，可以按文件名或产品、文章名搜索。「未使用」里列出没有用到的图片，可以批量删除。正在使用的图片不能删除；24 小时内上传的图片可能还在编辑中，不算未使用。

### 留言

可以查看全部或未读留言，标为已读或未读，删除留言。每条显示客户填写的联系方式、公司、国家、咨询的产品和提交时间。

### 外观

- **品牌色**：带实时预览，页脚深色和浅色背景自动搭配。默认蓝色 `#1a56a8`。颜色太浅、白字看不清时不能保存。
- **字体**：5 种风格，使用访客设备自带的字体，不从外部加载。
- **首页板块**：产品分类、产品、最新文章可以分别开关和调整顺序。
- **社交链接**：LinkedIn、Facebook、YouTube、Instagram、X、TikTok、WhatsApp，留空的不显示。

### 防误操作

- 所有删除，以及移除图片，都要输入 `delete` 才能确认。
- 有未保存的内容时，离开页面会提醒；图片没有传完时不能保存。
- 删除分类时，里面的产品或文章会保留，变成未分类。

## 暂不支持

- 同一个网站同时提供多种语言
- 一个后台管理多个网站
- 新留言的邮件通知，需要登录后台查看
- 多个管理员的权限划分
