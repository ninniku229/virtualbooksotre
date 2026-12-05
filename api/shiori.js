// 「しおり」: 棚に一言メモをはさんで、次に来た人が読めるようにする窓口。
// 保存先は「今日のお店」と同じ Upstash Redis（無料プラン: 月50万コマンドまで。超えても課金はされず止まるだけ）。
// 無料枠を絶対に超えないための仕組み:
//   - 読み込みは CDN に10分ためて、何人来ても Redis を読むのは10分に1回ほど
//   - 書き込みは 1日に店全体で DAILY_WRITES 枚まで、同じ人（IPから作った使い捨ての印）は1日3枚まで
//   - しおりの機能が1日に使える Redis のコマンド数に上限（DAILY_BUDGET）。超えたらその日は休み
//   - しおりは最大 MAX_KEEP 枚。古いものから消え、30日たつと表示されません
// 保存するのは「しおりの文・棚の場所・日時」だけ。名前やIPアドレスは保存しません。
import { createHash } from 'node:crypto';

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
const LIST = 'komorebi:shiori';
const REPORTS = 'komorebi:shiori:reports';
const MAX_KEEP = 80;          // 店に残るしおりの最大枚数
const MAX_LEN = 60;           // 1枚の文字数
const DAY_SEC = 24 * 3600;
const KEEP_MS = 30 * DAY_SEC * 1000; // 30日で表示しない
const PER_PERSON = 3;         // 1人1日あたりの枚数（通報も同じ枠で数える）
const DAILY_WRITES = 60;      // 店全体で1日に置ける枚数
const DAILY_BUDGET = 4000;    // しおり機能が1日に使うRedisコマンドの上限（月12万。無料枠50万の4分の1以下）
const HIDE_AT = 2;            // 通報がこの数たまったら全員に表示しない

// 不適切な言葉の簡易フィルタ（完全ではないので、通報でも隠せるようにしている）
const NG = ['死ね', '氏ね', '殺す', 'ころす', 'コロス', '殺せ', '消えろ', 'きえろ', 'クズ', 'ガイジ', 'がいじ', '池沼', 'キチガイ', 'きちがい', '基地外', 'デブ', 'アホ', 'うざい', 'ウザい', 'きもい', 'キモい', 'シナ人', 'ニガー', 'まんこ', 'マンコ', 'ちんこ', 'チンコ', 'ちんぽ', 'チンポ', 'セックス', 'せっくす', 'オナニー', 'おなにー', 'レイプ', 'れいぷ', 'パパ活', 'ぱぱかつ', '援交', 'ヤリモク', '出会い系', 'ライン交換', 'line交換', 'lineid', '副業', '稼げる', '儲かる', 'fuck', 'shit', 'bitch', 'nigger', 'cunt', 'porn'];

const flatten = s => s.normalize('NFKC').toLowerCase().replace(/[\s・._\-ー〜~!！?？。、,*＊]/g, '');
const NG_FLAT = NG.map(flatten);

const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 日本時間
const redis = cmds => fetch(URL_.replace(/\/$/, '') + '/pipeline', {
  method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds),
}).then(r => { if (!r.ok) throw new Error('redis ' + r.status); return r.json(); });

// 同じサーバーが温まっている間は、Redisに聞かずに断れるものは断る（連打・使いすぎの日）
let restDay = '';
const lastPost = new Map();

// しおりの機能が使ったコマンド数を数えながら実行する。上限を超えたら、その日は休み
async function run(cmds) {
  const d = today();
  if (restDay === d) throw Object.assign(new Error('rest'), { rest: true });
  const k = 'komorebi:shiori:budget:' + d;
  const out = await redis([['INCRBY', k, cmds.length + 2], ['EXPIRE', k, 2 * DAY_SEC], ...cmds]);
  if (Number(out[0].result) > DAILY_BUDGET) restDay = d;
  return out.slice(2);
}

export function clean(raw) {
  let t = String(raw || '').normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (!t) return { error: 'empty' };
  if ([...t].length > MAX_LEN) return { error: 'long' };
  if (/[\u0000-\u001f\u007f<>]/.test(t)) return { error: 'char' };
  const flat = flatten(t);
  if (/https?:|www|\.(com|net|jp|org|io|me|ly|co)\b|@[a-z0-9]/i.test(t)) return { error: 'link' };
  if (/\d{6,}/.test(t.replace(/[\s\-()]/g, ''))) return { error: 'number' };
  if (NG_FLAT.some(w => flat.includes(w))) return { error: 'word' };
  return { text: t };
}

const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? Math.round(n * 100) / 100 : null; };

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL_ || !TOKEN) return res.status(503).json({ error: 'not configured' });
  try {
    if (req.method === 'GET') {
      const [list, rep] = await run([['LRANGE', LIST, 0, MAX_KEEP - 1], ['HGETALL', REPORTS]]);
      const r = {}, a = rep.result || [];
      for (let i = 0; i < a.length; i += 2) r[a[i]] = Number(a[i + 1]);
      const now = Date.now(), notes = [];
      for (const s of list.result || []) {
        try { const n = JSON.parse(s); if (now - n.at < KEEP_MS && !(r[n.id] >= HIDE_AT)) notes.push(n); } catch (e) {}
      }
      // 10分間はCDNが同じ答えを返す（何人来てもRedisを読むのは10分に1回ほど）
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=600, stale-while-revalidate=600');
      return res.status(200).json({ notes, max: MAX_LEN });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'method' });

    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
    const d = today();
    // IPは保存せず、日付と混ぜた使い捨ての印にして「1日何枚」を数えるだけ（翌日には別の印になる）
    const who = createHash('sha256').update(d + '|' + ip + '|komorebi-shiori').digest('hex').slice(0, 20);
    const t = lastPost.get(who) || 0;
    if (Date.now() - t < 15e3) return res.status(429).json({ error: 'wait' });
    lastPost.set(who, Date.now()); if (lastPost.size > 500) lastPost.clear();

    let note = null;
    if (b.type === 'report') {
      if (!/^[a-z0-9]{6,16}$/.test(String(b.id || ''))) return res.status(400).json({ error: 'bad id' });
    } else {
      const c = clean(b.text);
      if (c.error) return res.status(400).json({ error: c.error });
      const x = num(b.x, -120, 120), y = num(b.y, -2, 30), z = num(b.z, -120, 120), ry = num(b.ry, -7, 7);
      if (x === null || y === null || z === null || ry === null) return res.status(400).json({ error: 'bad place' });
      const shelf = String(b.shelf || '').normalize('NFKC').slice(0, 24).replace(/[\u0000-\u001f<>]/g, '');
      note = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text: c.text, shelf, x, y, z, ry, at: Date.now() };
    }

    const kp = 'komorebi:shiori:who:' + who, kd = 'komorebi:shiori:day:' + d;
    const [p, all] = await run([['INCR', kp], ['EXPIRE', kp, DAY_SEC], ['INCR', kd], ['EXPIRE', kd, 2 * DAY_SEC]]).then(o => [Number(o[0].result), Number(o[2].result)]);
    if (p > PER_PERSON) return res.status(429).json({ error: 'person' });
    if (note && all > DAILY_WRITES) return res.status(429).json({ error: 'full' });

    if (note) {
      await run([['LPUSH', LIST, JSON.stringify(note)], ['LTRIM', LIST, 0, MAX_KEEP - 1]]);
      return res.status(200).json({ note });
    }
    // 同じ人が同じしおりを何度通報しても1回分
    const kr = 'komorebi:shiori:rep:' + b.id;
    const [added] = await run([['SADD', kr, who], ['EXPIRE', kr, 40 * DAY_SEC]]);
    if (Number(added.result) === 1) await run([['HINCRBY', REPORTS, b.id, 1], ['EXPIRE', REPORTS, 40 * DAY_SEC]]);
    return res.status(204).end();
  } catch (e) {
    if (e.rest) return res.status(503).json({ error: 'rest' });
    return res.status(502).json({ error: 'storage error' });
  }
}
