// 楽天ブックスAPIから「今売れている本」を取ってきて data/books.js と data/ranking.js を書き換えます。
// GitHub Actions から毎日実行されます。手元で試すときは:
//   RAKUTEN_APP_ID=... RAKUTEN_ACCESS_KEY=... RAKUTEN_AFFILIATE_ID=... SITE_URL=https://xxx.vercel.app node scripts/update-books.mjs
import { writeFileSync } from 'node:fs';
import jpeg from 'jpeg-js';
import { SHELVES, BOOKS_PER_SHELF, RANKING_GENRE, RANKING_SIZE } from './shelves.mjs';

const { RAKUTEN_APP_ID, RAKUTEN_ACCESS_KEY, RAKUTEN_AFFILIATE_ID, SITE_URL } = process.env;
if (!RAKUTEN_APP_ID || !RAKUTEN_ACCESS_KEY) { console.error('RAKUTEN_APP_ID と RAKUTEN_ACCESS_KEY が必要です'); process.exit(1); }
const ENDPOINT = process.env.RAKUTEN_ENDPOINT || 'https://openapi.rakuten.co.jp/services/api/BooksBook/Search/20170404';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function search(genreId, hits) {
  const p = new URLSearchParams({ applicationId: RAKUTEN_APP_ID, accessKey: RAKUTEN_ACCESS_KEY, booksGenreId: genreId, sort: 'sales', hits: String(hits), outOfStockFlag: '1', formatVersion: '2' });
  if (RAKUTEN_AFFILIATE_ID) p.set('affiliateId', RAKUTEN_AFFILIATE_ID);
  const headers = SITE_URL ? { Referer: SITE_URL.replace(/\/?$/, '/'), Origin: SITE_URL.replace(/\/$/, '') } : {};
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(`${ENDPOINT}?${p}`, { headers });
    if (res.status === 429) { await sleep(3000 * (attempt + 1)); continue; }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`楽天API ${res.status}: ${JSON.stringify(body)}`);
    return (body.Items || []).map(i => i.Item || i);
  }
  throw new Error('楽天API: リクエストが多すぎます(429)');
}

// 表紙の色を調べて背表紙の色にする（端の細い帯の、いちばん多い色）
async function coverColor(url) {
  try {
    const res = await fetch(url); if (!res.ok) return null;
    const img = jpeg.decode(Buffer.from(await res.arrayBuffer()), { useTArray: true, maxMemoryUsageInMB: 64 });
    const { width: w, height: h, data } = img, bins = new Map();
    for (let y = Math.floor(h * 0.05); y < h * 0.95; y += 2) for (let x = 0; x < w; x += 2) {
      const i = (y * w + x) * 4, r = data[i], g = data[i + 1], b = data[i + 2];
      if (r > 245 && g > 245 && b > 245) continue; // 余白の白は無視
      const k = (r >> 4) << 8 | (g >> 4) << 4 | (b >> 4), e = bins.get(k) || [0, 0, 0, 0];
      e[0]++; e[1] += r; e[2] += g; e[3] += b; bins.set(k, e);
    }
    let best = null; for (const e of bins.values()) if (!best || e[0] > best[0]) best = e;
    if (!best) return null;
    return '#' + [1, 2, 3].map(j => Math.round(best[j] / best[0]).toString(16).padStart(2, '0')).join('');
  } catch { return null; }
}

const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
const short = (s, n) => { s = clean(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
async function toBook(it) {
  const image = (it.largeImageUrl || it.mediumImageUrl || '').replace('?_ex=200x200', '?_ex=400x400');
  return {
    title: clean(it.title), author: clean(it.author).replace(/\/+/g, '・'),
    desc: short(it.itemCaption, 120) || [clean(it.publisherName), clean(it.salesDate)].filter(Boolean).join('・'),
    url: it.affiliateUrl || it.itemUrl, image, color: image ? await coverColor(image) : null,
    isbn: clean(it.isbn), publisher: clean(it.publisherName),
  };
}

const books = {}, seen = new Set();
for (const s of SHELVES) {
  const items = await search(s.genreId, 30); await sleep(1100);
  const list = [];
  for (const it of items) {
    if (list.length >= BOOKS_PER_SHELF || seen.has(it.isbn || it.title)) continue;
    seen.add(it.isbn || it.title); list.push(await toBook(it));
  }
  if (list.length < 4) throw new Error(`${s.name} の本が少なすぎます (${list.length}冊)`);
  books[s.name] = list; console.log(`${s.name}: ${list.length}冊`);
}
const rankItems = await search(RANKING_GENRE, RANKING_SIZE);
const ranking = [];
for (const it of rankItems.slice(0, RANKING_SIZE)) ranking.push(await toBook(it));

const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const head = `// このファイルは scripts/update-books.mjs が毎日自動で書き換えます（${today} 更新）。\n// データ提供: 楽天ウェブサービス\n`;
writeFileSync('data/books.js', `${head}window.SHOP_SOURCE = ${JSON.stringify({ name: 'rakuten', updated: today, affiliateId: RAKUTEN_AFFILIATE_ID || '' })};\nwindow.SHOP_BOOKS = ${JSON.stringify(books, null, 1)};\n`);
writeFileSync('data/ranking.js', `${head}window.SHOP_RANKING = ${JSON.stringify(ranking, null, 1)};\n`);
console.log(`ランキング: ${ranking.length}冊 / 更新日 ${today}`);
