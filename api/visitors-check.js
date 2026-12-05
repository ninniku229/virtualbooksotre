// 「ほかのお客さんの表示」と無料枠の点検用。鍵や通行証そのものは返しません。
// 返すもの: 鍵の形（App IDは公開の番号）、Ablyの今月・今日のメッセージ数、今月つながった人数、各部屋の人数、
// Upstashの今日の使用コマンド数と、それぞれの上限（api/_lib.js の LIMITS）。
import { LIMITS, hasRedis, redis, ablyUsage, jstDate } from './_lib.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const key = String(process.env.ABLY_API_KEY || '').trim();
  const shape = { controlToken: !!String(process.env.ABLY_CONTROL_TOKEN || '').trim(), looksLikeAblyKey: /^[\w-]+\.[\w-]+:[^\s]+$/.test(key), appId: key.split('.')[0].slice(0, 12) };
  if (!hasRedis) return res.status(200).json({ ok: false, step: 'redis', shape, limits: LIMITS });
  try {
    const now = Date.now(), month = jstDate().slice(0, 7);
    const rooms = Array.from({ length: LIMITS.rooms }, (_, n) => n + 1);
    const { res: r, used } = await redis([
      ['SCARD', 'komorebi:mau:' + month], ['GET', 'komorebi:ably-usage'],
      ...rooms.map(n => ['ZCOUNT', 'komorebi:room:' + n, now - 15 * 60e3, '+inf']),
    ]);
    let ably = null, ablyError = null;
    try { ably = await ablyUsage(key, r[1]); } catch (e) { ablyError = String(e.message || e); }
    const occupied = {}; rooms.forEach((n, i) => { const c = Number(r[2 + i]); if (c) occupied[n] = c; });
    return res.status(200).json({
      ok: !!ably, shape,
      ablyMessages: ably && { month: ably.month, day: ably.day, checkedAt: new Date(ably.at).toISOString() }, ablyError,
      monthlyUsers: Number(r[0]), rooms: occupied, upstashCommandsToday: used, limits: LIMITS,
    });
  } catch (e) {
    return res.status(200).json({ ok: false, step: 'redis', error: String(e.message || e), shape, limits: LIMITS });
  }
}
