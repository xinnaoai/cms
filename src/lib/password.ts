// 网站和 scripts/set-admin.ts 共用，不要在这里引入只有 Worker 才有的模块
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const COST = { N: 16384, r: 8, p: 1 };
const KEY_LENGTH = 32;

const derive = (password: string, salt: Buffer, cost: typeof COST) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize('NFC'), salt, KEY_LENGTH, cost, (error, key) => (error ? reject(error) : resolve(key))),
  );

const format = (salt: Buffer, key: Buffer) =>
  ['scrypt', COST.N, COST.r, COST.p, salt.toString('base64'), key.toString('base64')].join('$');

/** 格式：scrypt$N$r$p$盐$哈希。参数随哈希保存，以后可以提高强度而不影响旧密码。 */
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return format(salt, await derive(password, salt, COST));
}

// 账号不存在时也做一次同样耗时的计算，避免从响应时间看出账号是否存在
const DUMMY = format(Buffer.alloc(16), Buffer.alloc(KEY_LENGTH));

export async function verifyPassword(password: string, stored: string | undefined) {
  const [, N, r, p, salt, expected] = (stored ?? DUMMY).split('$');
  const key = await derive(password, Buffer.from(salt, 'base64'), { N: Number(N), r: Number(r), p: Number(p) });
  return timingSafeEqual(key, Buffer.from(expected, 'base64')) && stored !== undefined;
}

export const normalizeUsername = (value: string) => value.trim().toLowerCase();

export function usernameError(username: string) {
  return /^[a-z0-9._@-]{3,50}$/.test(username) ? '' : '账号需要 3 到 50 位，只能用字母、数字和 . _ @ -';
}

export function passwordError(password: string, username: string) {
  if (password.length < 10 || password.length > 128) return '密码需要 10 到 128 位。';
  if (password.toLowerCase().includes(username)) return '密码不能包含账号。';
  if (new Set(password).size < 5) return '密码太简单，请使用更多不同的字符。';
  return '';
}
