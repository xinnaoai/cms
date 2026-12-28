export const PAGE_SIZE = 20;

/** 读取表单文本：去掉首尾空格并限制长度。 */
export function field(form: FormData, name: string, max = 200) {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

export function intField(form: FormData, name: string) {
  const n = Number(field(form, name, 12));
  return Number.isSafeInteger(n) ? n : 0;
}

export const statusField = (form: FormData) =>
  field(form, 'status') === 'published' ? ('published' as const) : ('draft' as const);

/** 网址标识只含小写字母、数字和连字符；中文标题得不到结果时用随机串。 */
export function makeSlug(input: string, fallback: string) {
  const slug = (input || fallback)
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 100)
    .replace(/^-+|-+$/g, '');
  return slug || crypto.randomUUID().slice(0, 8);
}

export function isUniqueError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return error.message.includes('UNIQUE constraint failed') || isUniqueError(error.cause);
}

/** 把路由里的 id 转成正整数，不合法时返回 null。 */
export function parseId(value: string | undefined) {
  return value && /^[1-9]\d{0,14}$/.test(value) ? Number(value) : null;
}

export const parsePage = (value: string | null) => Math.min(parseId(value ?? '') ?? 1, 100000);

export const formatDate = (date: Date) =>
  date.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', dateStyle: 'short', timeStyle: 'short' });

/**
 * 保存内容并处理网址标识重复：手动填写的重复时返回 false 让用户改，
 * 自动生成的重复时加随机后缀再试一次。taken 用来检查共用同一网址的其他内容。
 */
export async function saveWithSlug(
  typed: string,
  title: string,
  save: (slug: string) => Promise<unknown>,
  taken: (slug: string) => Promise<boolean> = async () => false,
) {
  const slug = makeSlug(typed, title);
  if (!(await taken(slug))) {
    try {
      await save(slug);
      return true;
    } catch (error) {
      if (!isUniqueError(error)) throw error;
    }
  }
  if (typed) return false;
  await save(`${slug}-${crypto.randomUUID().slice(0, 6)}`);
  return true;
}

/** 在列表里删除后，回到原来的筛选条件和页码。 */
export function backTo(form: FormData, path: string, done: string) {
  const query = new URLSearchParams(field(form, 'back', 500));
  query.set('done', done);
  return `${path}?${query}`;
}

/** 列表里的发布开关，返回要改成的状态。 */
export function statusIntent(form: FormData) {
  const intent = form.get('intent');
  return intent === 'publish' ? ('published' as const) : intent === 'unpublish' ? ('draft' as const) : null;
}
