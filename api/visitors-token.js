// 「ほかのお客さんの表示」用の通行証（Ablyのトークンリクエスト）を発行する窓口。
// Ablyの鍵は Vercel の環境変数 ABLY_API_KEY にだけ置き、ブラウザには渡しません。
// 無料枠を超えないよう、ここで次の上限を確かめてから発行します（数字は api/_lib.js の LIMITS）。
//  - 今月つながったブラウザの数（AblyのMAU）  - Ablyの今月・今日のメッセージ数  - 1部屋の人数（満員なら次の部屋）
// 上限に当たったら 429 を返し、ブラウザは「ひとり見学モード」になります。Upstashが未設定のときも安全のため発行しません。
// 通行証は10分で切れ、その部屋のチャンネルだけで使えます。
import { createHmac, randomBytes } from 'node:crypto';
import { LIMITS, hasRedis, redis, ablyUsage, jstDate } from './_lib.js';

const ROOM_WINDOW = 15 * 60e3; // 最後の通行証から15分たった人は、部屋の人数から外す
const roomKey = n => 'komorebi:room:' + n;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const key = String(process.env.ABLY_API_KEY || '').trim();
  const i = key.indexOf(':');
  if (i < 1) return res.status(503).json({ error: 'not configured' });
  if (!hasRedis) return res.status(503).json({ error: 'counter not configured' });
  const id = String(req.query.id || '');
  if (!/^v[a-z0-9]{6,20}$/.test(id)) return res.status(400).json({ error: 'bad id' });
  let room = Number(req.query.room) || 0; if (!(room >= 1 && room <= LIMITS.rooms)) room = 0;

  const mau = 'komorebi:mau:' + jstDate().slice(0, 7), now = Date.now();
  try {
    const first = room || 1;
    const { res: [isMember, users, usageRaw, , inRoom, roomCount] } = await redis([
      ['SISMEMBER', mau, id], ['SCARD', mau], ['GET', 'komorebi:ably-usage'],
      ['ZREMRANGEBYSCORE', roomKey(first), 0, now - ROOM_WINDOW], ['ZSCORE', roomKey(first), id], ['ZCARD', roomKey(first)],
    ]);
    // 1) 今月の人数（新しい人だけ止める。もう来たことのある人は数が増えないので通す）
    if (!isMember && Number(users) >= LIMITS.ablyMonthlyUsers) return res.status(429).json({ error: 'busy', reason: 'monthly-users' });
    // 2) Ablyのメッセージ数（取れなければ安全側に倒して止める）
    let usage;
    try { usage = await ablyUsage(key, usageRaw); } catch { return res.status(429).json({ error: 'busy', reason: 'usage-unknown' }); }
    if (usage.month >= LIMITS.ablyMonthlyMessages) return res.status(429).json({ error: 'busy', reason: 'monthly-messages' });
    if (usage.day >= LIMITS.ablyDailyMessages) return res.status(429).json({ error: 'busy', reason: 'daily-messages' });
    // 3) 部屋（すでに入っている部屋はそのまま。新しく入るときは空いている部屋を前から探す）
    let pick = 0;
    if (room && inRoom !== null) pick = room;
    else if (Number(roomCount) < LIMITS.roomSize) pick = first;
    else {
      for (let n = 1; n <= LIMITS.rooms && !pick; n++) {
        if (n === first) continue;
        const { res: [, c] } = await redis([['ZREMRANGEBYSCORE', roomKey(n), 0, now - ROOM_WINDOW], ['ZCARD', roomKey(n)]]);
        if (Number(c) < LIMITS.roomSize) pick = n;
      }
    }
    if (!pick) return res.status(429).json({ error: 'busy', reason: 'rooms-full' });
    await redis([
      ...(isMember ? [] : [['SADD', mau, id], ['EXPIRE', mau, 40 * 86400]]),
      ['ZADD', roomKey(pick), now, id], ['EXPIRE', roomKey(pick), 3600],
    ]);

    const channel = 'komorebi:room' + pick;
    const t = {
      keyName: key.slice(0, i),
      ttl: 10 * 60 * 1000,
      capability: JSON.stringify({ [channel]: ['presence', 'publish', 'subscribe'] }),
      clientId: id,
      timestamp: now,
      nonce: randomBytes(16).toString('hex'),
    };
    t.mac = createHmac('sha256', key.slice(i + 1)).update([t.keyName, t.ttl, t.capability, t.clientId, t.timestamp, t.nonce].join('\n') + '\n').digest('base64');
    return res.status(200).json({ tokenRequest: t, room: pick, channel });
  } catch (e) {
    return res.status(429).json({ error: 'busy', reason: 'guard-error' });
  }
}
