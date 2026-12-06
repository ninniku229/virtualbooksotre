// 棚の本を作り直して data/books.js と data/ranking.js を書き換えます。GitHub Actions から毎日実行されます。
//
// 本の出どころは2通りあり、自動で切り替わります。
//   1) 楽天モード: 楽天のキー（RAKUTEN_APP_ID / RAKUTEN_ACCESS_KEY）があるとき。
//      楽天ブックスAPIの売れ筋順で棚を作り、購入リンクは楽天アフィリエイト。
//   2) 話題の本モード: 楽天のキーがないとき。
//      data/picks.json（店主＝Claude が毎週えらぶ「今話題の本」のISBNリスト）をもとに、
//      openBD（版元ドットコム）と Google ブックスから書誌と表紙を集める。購入リンクはAmazon（アソシエイトIDは js/config.js）。
//
// 手元で試すとき:
//   node scripts/update-books.mjs                         … 話題の本モード
//   RAKUTEN_APP_ID=... RAKUTEN_ACCESS_KEY=... RAKUTEN_AFFILIATE_ID=... SITE_URL=https://xxx.vercel.app node scripts/update-books.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import jpeg from 'jpeg-js';
import { SHELVES, BOOKS_PER_SHELF, RANKING_GENRE, RANKING_SIZE } from './shelves.mjs';

const { RAKUTEN_APP_ID, RAKUTEN_ACCESS_KEY, RAKUTEN_AFFILIATE_ID, SITE_URL } = process.env;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
const short = (s, n) => { s = clean(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

// 表紙の色を調べて背表紙の色にする（余白の白を除いて、いちばん多い色）
async function coverColor(url) {
  try {
    const res = await fetch(url); if (!res.ok) return null;
    const img = jpeg.decode(Buffer.from(await res.arrayBuffer()), { useTArray: true, maxMemoryUsageInMB: 64 });
    const { width: w, height: h, data } = img, bins = new Map();
    for (let y = Math.floor(h * 0.05); y < h * 0.95; y += 2) for (let x = 0; x < w; x += 2) {
      const i = (y * w + x) * 4, r = data[i], g = data[i + 1], b = data[i + 2];
      if (r > 245 && g > 245 && b > 245) continue;
      const k = (r >> 4) << 8 | (g >> 4) << 4 | (b >> 4), e = bins.get(k) || [0, 0, 0, 0];
      e[0]++; e[1] += r; e[2] += g; e[3] += b; bins.set(k, e);
    }
    let best = null; for (const e of bins.values()) if (!best || e[0] > best[0]) best = e;
    if (!best || best[0] < 20) return null; // 画像が小さすぎる・白紙（「画像なし」画像など）は使わない
    return '#' + [1, 2, 3].map(j => Math.round(best[j] / best[0]).toString(16).padStart(2, '0')).join('');
  } catch { return null; }
}

function writeData(source, books, ranking) {
  const credit = source.name === 'rakuten' ? 'データ提供: 楽天ウェブサービス' : '書誌・書影: openBD（版元ドットコム）／Google ブックス';
  const head = `// このファイルは scripts/update-books.mjs が自動で書き換えます（${today} 更新）。手で直さないでください。\n// ${credit}\n`;
  writeFileSync('data/books.js', `${head}window.SHOP_SOURCE = ${JSON.stringify(source)};\nwindow.SHOP_BOOKS = ${JSON.stringify(books, null, 1)};\n`);
  writeFileSync('data/ranking.js', `${head}window.SHOP_RANKING = ${JSON.stringify(ranking, null, 1)};\n`);
}

// ---------------- 1) 楽天モード ----------------
async function rakutenMode() {
  const ENDPOINT = process.env.RAKUTEN_ENDPOINT || 'https://openapi.rakuten.co.jp/services/api/BooksBook/Search/20170404';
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
  const ranking = [];
  for (const it of (await search(RANKING_GENRE, RANKING_SIZE)).slice(0, RANKING_SIZE)) ranking.push(await toBook(it));
  writeData({ name: 'rakuten', updated: today, affiliateId: RAKUTEN_AFFILIATE_ID || '' }, books, ranking);
  console.log(`楽天モード: ランキング ${ranking.length}冊 / ${today}`);
}

// ---------------- 2) 話題の本モード ----------------
const digits = s => String(s || '').replace(/[^0-9Xx]/g, '').toUpperCase();
function validIsbn13(s) { if (!/^97[89]\d{10}$/.test(s)) return false; const sum = [...s.slice(0, 12)].reduce((a, c, i) => a + +c * (i % 2 ? 3 : 1), 0); return (10 - sum % 10) % 10 === +s[12]; }
function isbn10(s13) { if (!s13.startsWith('978')) return ''; const b = s13.slice(3, 12); const sum = [...b].reduce((a, c, i) => a + +c * (10 - i), 0); const c = (11 - sum % 11) % 11; return b + (c === 10 ? 'X' : String(c)); }

async function openbd(isbns) {
  const out = {};
  const base = process.env.OPENBD_ENDPOINT || 'https://api.openbd.jp/v1/get';
  for (let i = 0; i < isbns.length; i += 100) {
    const chunk = isbns.slice(i, i + 100);
    try {
      const res = await fetch(`${base}?isbn=${chunk.join(',')}`);
      const arr = res.ok ? await res.json() : [];
      arr.forEach((d, j) => { if (d) out[chunk[j]] = d; });
    } catch (e) { console.warn('openBD に接続できませんでした:', e.message); }
    await sleep(500);
  }
  return out;
}
function openbdText(d) {
  const tc = d?.onix?.CollateralDetail?.TextContent || [];
  const pick = tc.find(t => t.TextType === '03') || tc.find(t => t.TextType === '02') || tc[0];
  return pick ? clean(pick.Text) : '';
}
async function googleCover(s13) {
  if (process.env.SKIP_GOOGLE) return '';
  try {
    const res = await fetch(`https://books.google.com/books?bibkeys=ISBN:${s13},ISBN:${isbn10(s13)}&jscmd=viewapi&callback=cb`);
    if (!res.ok) return '';
    const m = (await res.text()).match(/cb\((.*)\);?\s*$/s); if (!m) return '';
    const v = Object.values(JSON.parse(m[1])).find(x => x && x.thumbnail_url);
    return v ? v.thumbnail_url.replace(/^http:/, 'https:').replace(/&zoom=\d/, '&zoom=1').replace(/&edge=curl/, '') : '';
  } catch { return ''; }
}

async function picksMode() {
  const picks = JSON.parse(readFileSync('data/picks.json', 'utf8'));
  const entries = []; // {isbn, title, author, shelf}
  for (const [shelf, list] of Object.entries(picks.shelves || {})) for (const p of list) entries.push({ ...p, shelf });
  for (const p of picks.ranking || []) entries.push({ ...p, shelf: null });
  const all = [...new Set(entries.map(e => digits(e.isbn)).filter(validIsbn13))];
  const bad = entries.filter(e => !validIsbn13(digits(e.isbn)));
  if (bad.length) console.warn('ISBNの形がおかしいので表紙なし・Amazon検索リンクにします:', bad.map(e => `${e.title}(${e.isbn})`).join(', '));
  const meta = await openbd(all);
  const cache = {};
  async function toBook(e) {
    const s13 = digits(e.isbn), ok = validIsbn13(s13);
    if (ok && cache[s13]) return cache[s13];
    const d = ok ? meta[s13] : null, sm = d?.summary || {};
    let image = clean(sm.cover);
    let color = image ? await coverColor(image) : null;
    if (ok && !color) { const g = await googleCover(s13); if (g) { const c = await coverColor(g); if (c) { image = g; color = c; } } await sleep(300); }
    if (!color) image = '';
    const b = {
      title: clean(e.title) || clean(sm.title), author: clean(e.author) || clean(sm.author).replace(/／著|\s*著$/g, '').replace(/,/g, '・'),
      desc: short(e.desc || openbdText(d), 120) || [clean(sm.publisher) || clean(e.publisher), clean(e.note)].filter(Boolean).join('・'),
      asin: ok ? isbn10(s13) : '', image, color, isbn: ok ? s13 : '', publisher: clean(sm.publisher) || clean(e.publisher),
    };
    if (ok) cache[s13] = b;
    return b;
  }
  const books = {};
  for (const [shelf, list] of Object.entries(picks.shelves || {})) {
    books[shelf] = [];
    for (const p of list) books[shelf].push(await toBook(p));
    console.log(`${shelf}: ${books[shelf].length}冊（表紙あり ${books[shelf].filter(b => b.image).length}冊）`);
  }
  const ranking = [];
  for (const p of picks.ranking || []) ranking.push(await toBook(p));
  writeData({ name: 'picks', updated: picks.updated || today, label: picks.label || '' }, books, ranking);
  console.log(`話題の本モード: ランキング ${ranking.length}冊 / リスト更新日 ${picks.updated}`);
}

if (RAKUTEN_APP_ID && RAKUTEN_ACCESS_KEY) await rakutenMode(); else await picksMode();
