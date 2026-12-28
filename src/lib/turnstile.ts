/** 向 Cloudflare 验证 Turnstile 结果。密钥缺失、网络异常或超时都按未通过处理。 */
export async function verifyTurnstile(token: string, secret: string | undefined, ip: string | null) {
  if (!secret) {
    console.error('已设置 TURNSTILE_SITE_KEY，但缺少 TURNSTILE_SECRET，留言会全部被拒绝');
    return false;
  }
  if (!token) return false;
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret, response: token, ...(ip ? { remoteip: ip } : {}) }),
      signal: AbortSignal.timeout(8000),
    });
    const result = (await response.json()) as { success?: boolean };
    return result.success === true;
  } catch (error) {
    console.error('Turnstile 验证失败', error instanceof Error ? error.message : error);
    return false;
  }
}
