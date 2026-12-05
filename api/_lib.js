import { createHmac, randomBytes } from 'node:crypto';
// api/ の中で共有する小さな道具（ファイル名が _ で始まるので、Vercelでは公開されません）。
// 無料枠を絶対に超えないための「上限」はここにまとめています。数字を小さくすると、より早く止まります。
export const LIMITS = {
  // Ably（無料: 月500人・同時500接続・月600万メッセージ）
  ablyMonthlyUsers: 400,      // 今月つながった人（ブラウザ）の数がこれに達したら、新しい人はひとり見学モード
  ablyMonthlyMessages: 3500000, // Ablyの今月のメッセージ数がこれを超えたら、全員ひとり見学モード
  ablyDailyMessages: 120000,  // 1日でこれを超えたら、その日は全員ひとり見学モード（1日で使い切らないため）
  roomSize: 12,               // 1部屋（別館）の人数。満員なら次の部屋へ
  rooms: 20,                  // 部屋の数。全部満員なら、ひとり見学モード
  // Upstash（無料: 月50万コマンド）。しおり（api/shiori.js）が1日4000（月12万）を別に使うので、
  // こちら（今日のお店＋通行証）は1日1万（月30万）まで。合計で月42万に収まる
  upstashDailyCommands: 10000, // これを超えたら、その日は集計と通行証の発行を止める
};

const R_URL = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/$/, '');
const R_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
export const hasRedis = !!(R_URL && R_TOKEN);
export const jstDate = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 日本時間の日付
const dayKey = () => 'komorebi:budget:' + jstDate();

// 温まったサーバーでは、上限超えを覚えておいてUpstashに問い合わせない
let overUntil = 0;
export const upstashOver = () => Date.now() < overUntil;

// Upstashにまとめて命令を送る。毎回、今日の使用コマンド数も数える（その2コマンドも数に入れる）。
export async function redis(cmds) {
  if (!hasRedis) throw new Error('redis not configured');
  if (upstashOver()) throw new Error('upstash budget');
  const dk = dayKey();
  const all = [...cmds, ['INCRBY', dk, cmds.length + 2], ['EXPIRE', dk, 3 * 86400]];
  const r = await fetch(R_URL + '/pipeline', {
    method: 'POST', headers: { Authorization: 'Bearer ' + R_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(all),
  });
  if (!r.ok) throw new Error('redis ' + r.status);
  const out = await r.json();
  const used = Number(out[cmds.length] && out[cmds.length].result) || 0;
  if (used > LIMITS.upstashDailyCommands) overUntil = Date.now() + 10 * 60e3;
  return { res: out.slice(0, cmds.length).map(x => x.result), used };
}

// Ablyの使用量（今月・今日のメッセージ数）。Ablyへの問い合わせは5分に1回だけ（Upstashに覚えておく）。
export async function ablyUsage(key, cached) {
  if (cached) { try { const c = JSON.parse(cached); if (Date.now() - c.at < 5 * 60e3) return c; } catch {} }
  // 1) APIキー（サーバー用の名前 komorebi-server 付き。MAU料金のアカウントは名前なしだと 40161）
  // 2) だめなら、環境変数 ABLY_CONTROL_TOKEN（Ablyのアクセストークン、read:stats）で Control API から読む
  const ctl = String(process.env.ABLY_CONTROL_TOKEN || '').trim();
  const appId = key.split('.')[0];
  const q = unit => '/stats?unit=' + unit + '&limit=1&direction=backwards';
  // MAU料金のアカウントはAPIキー直接（Basic認証）だと 40161 になるので、
  // サーバーだけで使う短い通行証（clientId komorebi-server、60秒）を取ってから読む。
  const restBase = process.env.ABLY_REST_BASE || 'https://main.realtime.ably.net';
  let bearer = null;
  const serverToken = () => bearer || (bearer = (async () => {
    const i = key.indexOf(':');
    const t = { keyName: key.slice(0, i), ttl: 60e3, capability: JSON.stringify({ '*': ['*'] }), clientId: 'komorebi-server', timestamp: Date.now(), nonce: randomBytes(16).toString('hex') };
    t.mac = createHmac('sha256', key.slice(i + 1)).update([t.keyName, t.ttl, t.capability, t.clientId, t.timestamp, t.nonce].join('\n') + '\n').digest('base64');
    const r = await fetch(restBase + '/keys/' + encodeURIComponent(t.keyName) + '/requestToken', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(t) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.token) throw new Error('ably token ' + r.status + ' ' + ((j.error && j.error.code) || '') + ' ' + String((j.error && j.error.message) || '').slice(0, 120));
    return 'Bearer ' + Buffer.from(j.token).toString('base64');
  })());
  const ways = [{
    name: 'ably stats',
    url: unit => restBase + q(unit),
    headers: async () => ({ Authorization: await serverToken(), Accept: 'application/json' }),
  }];
  if (ctl) ways.push({
    name: 'ably control stats',
    url: unit => (process.env.ABLY_CONTROL_BASE || 'https://control.ably.net/v1') + '/apps/' + encodeURIComponent(appId) + q(unit),
    headers: async () => ({ Authorization: 'Bearer ' + ctl, Accept: 'application/json' }),
  });
  const get = async (w, unit) => fetch(w.url(unit), { headers: await w.headers() }).then(async r => {
    if (r.ok) return r.json();
    let code = '';
    try { const j = await r.json(); code = ' ' + ((j.error && j.error.code) || j.code || '') + ' ' + String((j.error && j.error.message) || j.message || '').slice(0, 120); } catch {}
    throw new Error(w.name + ' ' + r.status + code);
  });
  const count = s => {
    const e = Array.isArray(s) ? s[0] : s;
    if (!e) return 0;
    if (e.entries) return Number(e.entries['messages.all.all.count'] || 0);
    return Number(e.all && e.all.messages && e.all.messages.count || 0) || Number(e.all && e.all.all && e.all.all.count || 0);
  };
  let m, d; const errs = [];
  for (const w of ways) {
    try { [m, d] = await Promise.all([get(w, 'month'), get(w, 'day')]); break; } catch (e) { errs.push(String(e.message || e)); }
  }
  if (!m) throw new Error(errs.join(' / '));
  const u = { at: Date.now(), month: count(m), day: count(d), ok: true };
  await redis([['SET', 'komorebi:ably-usage', JSON.stringify(u), 'EX', 900]]);
  return u;
}
