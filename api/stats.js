// 「今日のお店」の集計。今日の来店者数と、よく立ち止まられている棚を数えます。
// 保存先は Upstash Redis（Vercel の Marketplace から無料で追加。環境変数は自動で入ります）。
// 数えるのは回数だけで、IPアドレスや端末の情報は保存しません。日付ごとのデータは3日で消えます。
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
const KEEP = 3 * 24 * 3600;

const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 日本時間の日付
const redis = cmds => fetch(URL_.replace(/\/$/, '') + '/pipeline', {
  method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds),
}).then(r => { if (!r.ok) throw new Error('redis ' + r.status); return r.json(); });

export default async function handler(req, res) {
  if (!URL_ || !TOKEN) { res.setHeader('Cache-Control', 'no-store'); return res.status(503).json({ error: 'not configured' }); }
  const d = today(), kv = 'komorebi:visits:' + d, ks = 'komorebi:stays:' + d;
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
    const [v, s] = await redis([['GET', kv], ['ZREVRANGE', ks, 0, 9, 'WITHSCORES']]);
    const list = s.result || [], shelves = [];
    for (let i = 0; i < list.length; i += 2) shelves.push({ genre: list[i], count: Number(list[i + 1]) });
    res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=60'); // 1分ごとにまとめて読む（無料枠の節約）
    return res.status(200).json({ date: d, visitors: Number(v.result || 0), shelves });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ error: 'storage error' });
  }
}
