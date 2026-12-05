// 「今日のお店」の集計。今日の来店者数と、よく立ち止まられている棚を数えます。
// 保存先は Upstash Redis（Vercel の Marketplace から無料で追加。環境変数は自動で入ります）。
// 数えるのは回数だけで、IPアドレスや端末の情報は保存しません。日付ごとのデータは3日で消えます。
// Upstashの無料枠を超えないよう、今日の使用コマンド数が上限（api/_lib.js、1日1万）に達したら、その日は記録を止めます。
import { hasRedis, redis, jstDate } from './_lib.js';

const KEEP = 3 * 24 * 3600;

export default async function handler(req, res) {
  if (!hasRedis) { res.setHeader('Cache-Control', 'no-store'); return res.status(503).json({ error: 'not configured' }); }
  const d = jstDate(), kv = 'komorebi:visits:' + d, ks = 'komorebi:stays:' + d;
  try {
    if (req.method === 'POST') {
      res.setHeader('Cache-Control', 'no-store');
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      if (b.type === 'visit') await redis([['INCR', kv], ['EXPIRE', kv, KEEP]]);
      else if (b.type === 'stay') {
        const g = String(b.genre || '').trim();
        if (!g || g.length > 24 || /[\u0000-\u001f<>]/.test(g)) return res.status(400).json({ error: 'bad genre' });
        await redis([['ZINCRBY', ks, 1, g], ['ZREMRANGEBYRANK', ks, 0, -41], ['EXPIRE', ks, KEEP]]);
      } else return res.status(400).json({ error: 'bad type' });
      return res.status(204).end();
    }
    // 読み出しは5分ごとにまとめる（?付きのURLでキャッシュをすり抜けて回数を増やされないように断る）
    if (String(req.url || '').includes('?')) return res.status(400).json({ error: 'no query' });
    const { res: [v, s] } = await redis([['GET', kv], ['ZREVRANGE', ks, 0, 9, 'WITHSCORES']]);
    const list = s || [], shelves = [];
    for (let i = 0; i < list.length; i += 2) shelves.push({ genre: list[i], count: Number(list[i + 1]) });
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
    return res.status(200).json({ date: d, visitors: Number(v || 0), shelves });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(e.message === 'upstash budget' ? 429 : 502).json({ error: 'storage unavailable' });
  }
}
