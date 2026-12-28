import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

const id = () => integer('id').primaryKey({ autoIncrement: true });
const createdAt = () =>
  integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`);
const updatedAt = () =>
  integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`)
    .$onUpdate(() => new Date());
const status = () => text('status', { enum: ['draft', 'published'] }).notNull().default('draft');

export const categories = sqliteTable(
  'categories',
  {
    id: id(),
    type: text('type', { enum: ['post', 'product'] }).notNull(),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    /** 图片和描述目前只有产品分类使用 */
    description: text('description').notNull().default(''),
    imageKey: text('image_key'),
    sort: integer('sort').notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('categories_type_slug').on(t.type, t.slug)],
);

export const posts = sqliteTable(
  'posts',
  {
    id: id(),
    title: text('title').notNull(),
    slug: text('slug').notNull().unique(),
    summary: text('summary').notNull().default(''),
    content: text('content').notNull().default(''),
    coverKey: text('cover_key'),
    categoryId: integer('category_id').references(() => categories.id, { onDelete: 'set null' }),
    status: status(),
    seoTitle: text('seo_title').notNull().default(''),
    seoDescription: text('seo_description').notNull().default(''),
    /** 首次发布时间，之后不再变动 */
    publishedAt: integer('published_at', { mode: 'timestamp' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('posts_status_published').on(t.status, t.publishedAt),
    index('posts_category').on(t.categoryId),
  ],
);

/** 单页：独立的介绍页，网址是 /slug */
export const pages = sqliteTable('pages', {
  id: id(),
  title: text('title').notNull(),
  slug: text('slug').notNull().unique(),
  summary: text('summary').notNull().default(''),
  content: text('content').notNull().default(''),
  imageKey: text('image_key'),
  status: status(),
  /** 是否出现在顶部和页脚导航 */
  inNav: integer('in_nav', { mode: 'boolean' }).notNull().default(false),
  /** 导航里的顺序，数字越小越靠前 */
  sort: integer('sort').notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const products = sqliteTable(
  'products',
  {
    id: id(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    model: text('model').notNull().default(''),
    summary: text('summary').notNull().default(''),
    content: text('content').notNull().default(''),
    categoryId: integer('category_id').references(() => categories.id, { onDelete: 'set null' }),
    status: status(),
    /** 数字越小越靠前 */
    sort: integer('sort').notNull().default(0),
    seoTitle: text('seo_title').notNull().default(''),
    seoDescription: text('seo_description').notNull().default(''),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('products_status_sort').on(t.status, t.sort),
    index('products_category').on(t.categoryId),
  ],
);

/** sort 最小的一张是主图 */
export const productImages = sqliteTable(
  'product_images',
  {
    id: id(),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    key: text('key').notNull(),
    alt: text('alt').notNull().default(''),
    sort: integer('sort').notNull().default(0),
  },
  (t) => [index('product_images_product').on(t.productId, t.sort)],
);

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull().default(''),
});

export const inquiries = sqliteTable(
  'inquiries',
  {
    id: id(),
    name: text('name').notNull(),
    email: text('email').notNull().default(''),
    phone: text('phone').notNull().default(''),
    company: text('company').notNull().default(''),
    country: text('country').notNull().default(''),
    message: text('message').notNull(),
    productId: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
    isRead: integer('is_read', { mode: 'boolean' }).notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index('inquiries_created').on(t.createdAt)],
);

export const admins = sqliteTable('admins', {
  id: id(),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const sessions = sqliteTable(
  'sessions',
  {
    /** 只存 Cookie 令牌的 SHA-256，数据库泄露时不能直接用来登录 */
    tokenHash: text('token_hash').primaryKey(),
    adminId: integer('admin_id')
      .notNull()
      .references(() => admins.id, { onDelete: 'cascade' }),
    expiresAt: integer('expires_at', { mode: 'timestamp' }).notNull(),
  },
  (t) => [index('sessions_admin').on(t.adminId), index('sessions_expires').on(t.expiresAt)],
);

/** 密码尝试计数，key 形如 ip:1.2.3.4、user:admin */
export const loginAttempts = sqliteTable('login_attempts', {
  key: text('key').primaryKey(),
  count: integer('count').notNull(),
  resetAt: integer('reset_at', { mode: 'timestamp' }).notNull(),
});
