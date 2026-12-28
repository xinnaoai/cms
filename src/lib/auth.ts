import type { APIContext } from 'astro';
import { and, eq, gt, inArray, lte, sql } from 'drizzle-orm';
import { admins, db, loginAttempts, sessions } from '@/db';

type Cookies = APIContext['cookies'];

const SESSION_DAYS = 7;
const WINDOW_MS = 15 * 60 * 1000;
/** 15 分钟内允许的次数：前三项是密码尝试，inquiry 是同一 IP 提交留言 */
const LIMITS = { ip: 5, user: 30, account: 5, inquiry: 5 };

// 本地是 http，浏览器不接受 __Host- 和 Secure，所以只在线上使用
const COOKIE = import.meta.env.DEV ? 'admin_session' : '__Host-admin_session';
const cookieOptions = { path: '/', httpOnly: true, sameSite: 'lax', secure: !import.meta.env.DEV } as const;

async function sha256(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Buffer.from(digest).toString('hex');
}

/** 新建会话并写入 Cookie，顺带清理过期会话。 */
export async function startSession(cookies: Cookies, adminId: number) {
  const token = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.batch([
    db.delete(sessions).where(lte(sessions.expiresAt, new Date())),
    db.insert(sessions).values({ tokenHash: await sha256(token), adminId, expiresAt }),
  ]);
  cookies.set(COOKIE, token, { ...cookieOptions, expires: expiresAt });
}

export async function currentAdmin(cookies: Cookies) {
  const token = cookies.get(COOKIE)?.value;
  if (!token) return null;
  const [admin] = await db
    .select({ id: admins.id, username: admins.username })
    .from(sessions)
    .innerJoin(admins, eq(sessions.adminId, admins.id))
    .where(and(eq(sessions.tokenHash, await sha256(token)), gt(sessions.expiresAt, new Date())));
  return admin ?? null;
}

export async function endSession(cookies: Cookies) {
  const token = cookies.get(COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, await sha256(token)));
  cookies.delete(COOKIE, cookieOptions);
}

/** 登录来源。IPv6 用户通常拥有整个 /64 网段，按网段计数，防止换地址绕过。 */
function clientIp(request: Request) {
  const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head, tail] = ip.toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const gap = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length);
  return [...left, ...Array<string>(gap).fill('0'), ...right]
    .slice(0, 4)
    .map((part) => parseInt(part, 16).toString(16))
    .join(':');
}

export const attemptKeys = {
  ip: (request: Request) => `ip:${clientIp(request)}`,
  user: (username: string) => `user:${username}`,
  account: (id: number) => `account:${id}`,
  inquiry: (request: Request) => `inquiry:${clientIp(request)}`,
};

/**
 * 记一次尝试，超过上限时返回还要等的分钟数，否则返回 0。
 * 先计数再验证密码，并且只用一条 SQL，这样同时发来的大量请求也绕不过上限。
 */
export async function takeAttempt(kind: keyof typeof LIMITS, key: string) {
  const now = Date.now();
  const seconds = Math.floor(now / 1000);
  const expired = sql`${loginAttempts.resetAt} <= ${seconds}`;
  const [row] = await db
    .insert(loginAttempts)
    .values({ key, count: 1, resetAt: new Date(now + WINDOW_MS) })
    .onConflictDoUpdate({
      target: loginAttempts.key,
      set: {
        count: sql`case when ${expired} then 1 else ${loginAttempts.count} + 1 end`,
        resetAt: sql`case when ${expired} then excluded.reset_at else ${loginAttempts.resetAt} end`,
      },
    })
    .returning();
  if (row.count <= LIMITS[kind]) return 0;
  return Math.max(1, Math.ceil((row.resetAt.getTime() - now) / 60_000));
}

/** 密码正确后清除计数，顺带删掉过期记录。 */
export async function clearAttempts(...keys: string[]) {
  await db.batch([
    db.delete(loginAttempts).where(inArray(loginAttempts.key, keys)),
    db.delete(loginAttempts).where(lte(loginAttempts.resetAt, new Date())),
  ]);
}

export const waitMessage = (minutes: number) => `尝试次数过多，请 ${minutes} 分钟后再试。`;
