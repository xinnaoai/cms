// 创建管理员，或重置已有管理员的密码（忘记密码时使用）。
//   npm run admin:set                    本地数据库
//   npm run admin:set -- <线上数据库 ID>   线上数据库
import { execFileSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { hashPassword, normalizeUsername, passwordError, usernameError } from '../src/lib/password.ts';

const LOCAL_ID = '00000000-0000-4000-8000-000000000001';
const remoteId = process.argv[2];

let hidden = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  },
});
const rl = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
const lines = rl[Symbol.asyncIterator]();

async function ask(question: string, secret = false) {
  process.stdout.write(question);
  hidden = secret;
  const { value } = await lines.next();
  hidden = false;
  if (secret) process.stdout.write('\n');
  return String(value ?? '');
}

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}

console.log(remoteId ? '将写入线上数据库。' : '将写入本地数据库。');
const username = normalizeUsername(await ask('账号：'));
const nameProblem = usernameError(username);
if (nameProblem) stop(nameProblem);

const password = await ask('密码（至少 10 位，输入时不显示）：', true);
const passwordProblem = passwordError(password, username);
if (passwordProblem) stop(passwordProblem);
if ((await ask('再输入一次密码：', true)) !== password) stop('两次输入的密码不一致。');
rl.close();

// 账号的字符已限定，哈希是 base64，都不含引号，可以直接拼进 SQL
const hash = await hashPassword(password);
const sql = [
  `insert into admins (username, password_hash) values ('${username}', '${hash}')
   on conflict (username) do update set password_hash = excluded.password_hash, updated_at = unixepoch()`,
  `delete from sessions where admin_id = (select id from admins where username = '${username}')`,
  `delete from login_attempts`,
].join('; ');

try {
  execFileSync('npx', ['cf', 'd1', 'raw', remoteId ?? LOCAL_ID, ...(remoteId ? [] : ['--local']), '--sql', sql], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
} catch (error) {
  stop(`写入失败：\n${String((error as { stderr?: Buffer }).stderr ?? error)}`);
}
console.log(`完成。账号 ${username} 现在可以登录，该账号之前的登录已全部退出。`);
