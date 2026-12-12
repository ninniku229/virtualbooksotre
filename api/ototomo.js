// 「音とも」: 音楽の趣味が似ているXユーザーを見つける試作（ototomo.html）。
// 自分で登録した人だけを載せる（Xから集めたりはしない）。保存先は「今日のお店」と同じ Upstash Redis で、
// コマンド数は api/_lib.js の redis() で数え、1日の上限を超えたら止まる。保存するのはXのハンドル・好きなアーティスト・
// ジャンル・ひとことだけ。IPアドレスや端末の情報は保存しない。登録はブラウザごとの番号でしか本人確認していない（自己申告）。
import { hasRedis, redis } from './_lib.js';

const P = 'komorebi:ototomo:';
const PROFILES = P + 'profiles';
const ownerKey = h => P + 'owner:' + h;
const MAX_PROFILES = 2000;
const TAGS = ['シューゲイザー', 'インディーロック', '華語ポップ', 'シティポップ', 'J-POP', 'K-POP', 'ヒップホップ', 'ボカロ', 'アニソン', 'エレクトロ', 'ポストロック', 'R&B', 'パンク', 'メタル', 'ジャズ', 'フォーク'];

const clean = (v, max) => String(v == null ? '' : v).normalize('NFKC').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
const okHandle = h => /^[A-Za-z0-9_]{1,15}$/.test(h);
const okCid = c => /^[a-z0-9]{12,40}$/.test(c);

export default async function handler(req, res) {
  if (!hasRedis) { res.setHeader('Cache-Control', 'no-store'); return res.status(503).json({ error: 'not configured' }); }
  try {
    if (req.method === 'POST') {
      res.setHeader('Cache-Control', 'no-store');
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const cid = String(b.cid || '');
      const h = String(b.h || '').replace(/^@/, '');
      if (!okCid(cid) || !okHandle(h)) return res.status(400).json({ error: 'bad handle' });
      const key = h.toLowerCase();
      if (b.type === 'save') {
        const artists = [...new Set((Array.isArray(b.artists) ? b.artists : []).map(a => clean(a, 40)).filter(Boolean))].slice(0, 12);
        const tags = (Array.isArray(b.tags) ? b.tags : []).filter(t => TAGS.includes(t)).slice(0, 5);
        const bio = clean(b.bio, 60);
        if (artists.length < 3) return res.status(400).json({ error: 'need 3 artists' });
        if (/https?:|www\./i.test(artists.join(' ') + bio)) return res.status(400).json({ error: 'no links' });
        // ハンドルは最初に登録したブラウザのもの（なりすまし対策の最低限）
        const { res: [, owner, count] } = await redis([['SET', ownerKey(key), cid, 'NX'], ['GET', ownerKey(key)], ['HLEN', PROFILES]]);
        if (owner !== cid) return res.status(409).json({ error: 'handle taken' });
        if (Number(count) >= MAX_PROFILES) return res.status(507).json({ error: 'full' });
        const p = { h, artists, tags, bio, at: Date.now() };
        await redis([['HSET', PROFILES, key, JSON.stringify(p)]]);
        return res.status(200).json({ profile: p });
      }
      if (b.type === 'delete') {
        const { res: [owner] } = await redis([['GET', ownerKey(key)]]);
        if (owner !== cid) return res.status(403).json({ error: 'not owner' });
        await redis([['HDEL', PROFILES, key], ['DEL', ownerKey(key)]]);
        return res.status(204).end();
      }
      return res.status(400).json({ error: 'bad type' });
    }
    // 読み出しは2分ごとにまとめる（?付きURLでキャッシュをすり抜けて回数を増やされないように断る）
    if (String(req.url || '').includes('?')) return res.status(400).json({ error: 'no query' });
    const { res: [all] } = await redis([['HGETALL', PROFILES]]);
    const profiles = [];
    if (Array.isArray(all)) for (let i = 1; i < all.length; i += 2) { try { profiles.push(JSON.parse(all[i])); } catch {} }
    res.setHeader('Cache-Control', 'public, max-age=20, s-maxage=120');
    return res.status(200).json({ profiles });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(e.message === 'upstash budget' ? 429 : 502).json({ error: 'storage unavailable' });
  }
}
