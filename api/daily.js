// 「きょうの1曲」: 毎日のお題に1曲で答え、みんなの答えを見る試作（daily.html）。
// 保存先は「今日のお店」と同じ Upstash Redis。コマンド数は api/_lib.js の redis() で数え、1日の上限を超えたら止まる。
// 保存するのは答え（曲名・アーティスト・ひとこと・ニックネーム）だけ。IPアドレスや端末の情報は保存しない。8日で消える。
import { hasRedis, redis, jstDate } from './_lib.js';

const KEEP = 8 * 24 * 3600;
const MAX_ANSWERS = 300;
const P = 'komorebi:daily:';
const ansKey = d => P + d + ':answers';
const likeKey = d => P + d + ':likes';
const whoKey = (d, cid) => P + d + ':who:' + cid;
const prevDate = d => new Date(Date.parse(d + 'T00:00:00Z') - 86400e3).toISOString().slice(0, 10);

const clean = (v, max) => String(v == null ? '' : v).normalize('NFKC').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
const songKey = (t, a) => (t + '|' + a).normalize('NFKC').toLowerCase().replace(/[\s\-_・.,、。!?！？'"’“”()（）\[\]【】「」『』~〜]/g, '');
const parse = list => (list || []).map(s => { try { return JSON.parse(s); } catch { return null; } }).filter(Boolean);

function top(answers, n) {
  const m = new Map();
  for (const a of answers) {
    const k = songKey(a.t, a.a);
    const e = m.get(k) || { t: a.t, a: a.a, count: 0 };
    e.count++; m.set(k, e);
  }
  return [...m.values()].sort((x, y) => y.count - x.count).slice(0, n);
}

export default async function handler(req, res) {
  if (!hasRedis) { res.setHeader('Cache-Control', 'no-store'); return res.status(503).json({ error: 'not configured' }); }
  const d = jstDate();
  try {
    if (req.method === 'POST') {
      res.setHeader('Cache-Control', 'no-store');
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      if (b.type === 'answer') {
        const cid = String(b.cid || '');
        if (!/^[a-z0-9]{12,40}$/.test(cid)) return res.status(400).json({ error: 'bad id' });
        const a = { id: Math.random().toString(36).slice(2, 12), t: clean(b.t, 40), a: clean(b.a, 40), c: clean(b.c, 60), n: clean(b.n, 16), at: Date.now() };
        if (!a.t || !a.a) return res.status(400).json({ error: 'title and artist required' });
        if (/https?:|www\./i.test(a.c + a.n + a.t + a.a)) return res.status(400).json({ error: 'no links' });
        // 1人1日1回（ブラウザごとの番号で判定。番号そのものは2日で消える）
        const { res: [ok] } = await redis([['SET', whoKey(d, cid), '1', 'NX', 'EX', 2 * 86400]]);
        if (ok !== 'OK') return res.status(409).json({ error: 'already answered' });
        await redis([['LPUSH', ansKey(d), JSON.stringify(a)], ['LTRIM', ansKey(d), 0, MAX_ANSWERS - 1], ['EXPIRE', ansKey(d), KEEP]]);
        return res.status(200).json({ answer: a });
      }
      if (b.type === 'like') {
        const id = String(b.id || '');
        if (!/^[a-z0-9]{4,16}$/.test(id)) return res.status(400).json({ error: 'bad id' });
        await redis([['HINCRBY', likeKey(d), id, 1], ['EXPIRE', likeKey(d), KEEP]]);
        return res.status(204).end();
      }
      return res.status(400).json({ error: 'bad type' });
    }
    // 読み出しは1分ごとにまとめる（?付きURLでキャッシュをすり抜けて回数を増やされないように断る）
    if (String(req.url || '').includes('?')) return res.status(400).json({ error: 'no query' });
    const y = prevDate(d);
    const { res: [list, likes, ylist] } = await redis([
      ['LRANGE', ansKey(d), 0, MAX_ANSWERS - 1],
      ['HGETALL', likeKey(d)],
      ['LRANGE', ansKey(y), 0, MAX_ANSWERS - 1],
    ]);
    const lk = {};
    if (Array.isArray(likes)) for (let i = 0; i < likes.length; i += 2) lk[likes[i]] = Number(likes[i + 1]) || 0;
    const answers = parse(list).map(a => ({ ...a, likes: lk[a.id] || 0 }));
    const yAnswers = parse(ylist);
    res.setHeader('Cache-Control', 'public, max-age=15, s-maxage=60');
    return res.status(200).json({ date: d, answers, yesterday: { date: y, count: yAnswers.length, top: top(yAnswers, 3) } });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(e.message === 'upstash budget' ? 429 : 502).json({ error: 'storage unavailable' });
  }
}
