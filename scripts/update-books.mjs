// 棚の本を作り直して data/books.js と data/ranking.js を書き換えます。GitHub Actions から毎日実行されます。
//
// 本の出どころは2通りあり、自動で切り替わります。
//   1) 楽天モード: 楽天のキー（RAKUTEN_APP_ID / RAKUTEN_ACCESS_KEY）があるとき。
//      楽天ブックスAPIの売れ筋順で棚を作り、購入リンクは楽天アフィリエイト。
//   2) 話題の本モード: 楽天のキーがないとき。
//      data/picks.json（店主＝Claude が毎週えらぶ「今話題の本」のISBNリスト）をもとに、
//      openBD（版元ドットコム）と Google ブックスから書誌と表紙を集める。購入リンクはAmazon（アソシエイトIDは js/config.js）。
//      棚が約1000冊になるよう、足りない分は openBD の新刊（表紙のある本）で埋める（週1回入れ替え、cache/filler.json）。
// 冊数は scripts/shelves.mjs で決めます。表紙の色は cache/colors.json におぼえておき、毎回すべての表紙を取り直さないようにします。
//
// 手元で試すとき:
//   node scripts/update-books.mjs                         … 話題の本モード
//   RAKUTEN_APP_ID=... RAKUTEN_ACCESS_KEY=... RAKUTEN_AFFILIATE_ID=... SITE_URL=https://xxx.vercel.app node scripts/update-books.mjs
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import jpeg from 'jpeg-js';
import { SHELVES, RANKING_GENRE, RANKING_SIZE, PICKS_SHELVES, shelfOfCcode } from './shelves.mjs';

const { RAKUTEN_APP_ID, RAKUTEN_ACCESS_KEY, RAKUTEN_AFFILIATE_ID, SITE_URL } = process.env;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
const short = (s, n) => { s = clean(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const readJSON = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return d; } };
const writeJSON = (f, v) => { mkdirSync('cache', { recursive: true }); writeFileSync(f, JSON.stringify(v)); };

// 表紙の色のおぼえ（URL → 色。'' は「使えない画像」）。1000冊の表紙を毎日取り直さないため
const COLORS = readJSON('cache/colors.json', {});
async function colorOf(url) {
  if (!url) return null;
  if (url in COLORS) return COLORS[url] || null;
  const c = await coverColor(url); COLORS[url] = c || ''; return c;
}
// 4つずつ並行して処理する（相手のサーバーに負担をかけすぎない）
async function pool(items, fn, n = 4) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } })); return out; }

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
  // 空の項目（null や ''）は書かない（ファイルを小さくして、お店を早く開くため）
  writeFileSync('data/books.js', `${head}window.SHOP_SOURCE = ${JSON.stringify(source)};\nwindow.SHOP_BOOKS = ${JSON.stringify(books, (k, v) => v === null || v === '' ? undefined : v).replace(/\},\{/g, '},\n{')};\n`);
  writeFileSync('data/ranking.js', `${head}window.SHOP_RANKING = ${JSON.stringify(ranking, null, 1)};\n`);
  // 使わなくなった表紙の色は捨てる（ファイルが大きくなりすぎないように）
  const used = new Set([...Object.values(books).flat(), ...ranking].map(b => b.image).filter(Boolean));
  for (const k of Object.keys(COLORS)) if (!used.has(k) && COLORS[k]) delete COLORS[k];
  writeJSON('cache/colors.json', COLORS);
  const n = Object.values(books).reduce((a, l) => a + l.length, 0);
  console.log(`棚の本: ${n}冊（表紙あり ${Object.values(books).flat().filter(b => b.image).length}冊）`);
}

// ---------------- 1) 楽天モード ----------------
async function rakutenMode() {
  const ENDPOINT = process.env.RAKUTEN_ENDPOINT || 'https://openapi.rakuten.co.jp/services/api/BooksBook/Search/20170404';
  async function search(genreId, hits, page = 1) {
    const p = new URLSearchParams({ applicationId: RAKUTEN_APP_ID, accessKey: RAKUTEN_ACCESS_KEY, booksGenreId: genreId, sort: 'sales', hits: String(hits), page: String(page), outOfStockFlag: '1', formatVersion: '2' });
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
    const image = (it.largeImageUrl || it.mediumImageUrl || '').replace('?_ex=200x200', '?_ex=300x300');
    return {
      title: clean(it.title), author: clean(it.author).replace(/\/+/g, '・'),
      desc: short(it.itemCaption, 50) || [clean(it.publisherName), clean(it.salesDate)].filter(Boolean).join('・'),
      url: it.affiliateUrl || it.itemUrl, image, color: await colorOf(image),
      isbn: clean(it.isbn),
    };
  }
  // ジャンルごとに売れ筋順で count 冊まで（1ページ30冊。楽天の決まりで1秒に1回まで）
  const books = {}, seen = new Set();
  for (const s of SHELVES) {
    const items = [];
    for (let page = 1; items.length < s.count && page <= 100; page++) {
      const got = await search(s.genreId, 30, page); await sleep(+process.env.RAKUTEN_WAIT || 1100);
      const before = items.length;
      for (const it of got) { const k = it.isbn || it.title; if (items.length < s.count && !seen.has(k)) { seen.add(k); items.push(it); } }
      if (got.length < 30 || items.length === before) break;
    }
    const list = await pool(items, toBook);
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

// ---- openBD の新刊で棚を埋める ----
// openBD に登録された本（版元ドットコムの会員出版社など）のうち、表紙があって最近出た本を、Cコードで棚に分ける。
// 売れ筋の順位ではないので、店内では「新刊」として扱う。重いので週1回だけ作り直し、ほかの日は cache/filler.json を使う。
const FILLER_V = 5; // 集め方を変えたら上げる（古いおぼえを使わず作り直す）
const NG = /成人|アダルト|官能|R-?18|18禁|写真集/;
function seriesKey(t) { return t.normalize('NFKC').trim().replace(/(\s+(第?\d+巻?|[上中下]巻?)|\s*[(][上中下\d]+[)]|第\d+巻)+$/, '').trim(); }
function pubYm(s) { const d = String(s || '').replace(/\D/g, ''); return d.length >= 6 ? +d.slice(0, 6) : 0; }
function ccode(d) { const sub = d?.onix?.DescriptiveDetail?.Subject || []; const c = sub.find(x => x.SubjectSchemeIdentifier === '78'); return c ? clean(c.SubjectCode) : ''; }
async function openbdFiller(need, taken) {
  const total = Object.values(need).reduce((a, n) => a + n, 0);
  if (!total) return {};
  const old = readJSON('cache/filler.json', null);
  const fresh = old && old.v === FILLER_V && old.books && (Date.parse(today) - Date.parse(old.updated)) < 7 * 864e5 && !process.env.FORCE_FILLER;
  let pool0 = null;
  if (fresh) pool0 = old.books;
  else {
    try { pool0 = await scanOpenbd(need); writeJSON('cache/filler.json', { v: FILLER_V, updated: today, books: pool0 }); }
    catch (e) { console.warn('openBD の新刊を集められませんでした。前回の分を使います:', e.message); pool0 = old?.books || {}; }
  }
  const out = {};
  for (const [shelf, n] of Object.entries(need)) {
    out[shelf] = (pool0[shelf] || []).filter(b => !taken.has(b.isbn) && !taken.has(b.title)).slice(0, n);
    out[shelf].forEach(b => { taken.add(b.isbn); taken.add(b.title); });
  }
  // 新刊が足りない棚（ビジネスなど）の分は、ほかの棚の新刊を多めに並べて合計を保つ
  let lack = Object.entries(need).reduce((a, [k, n]) => a + n - out[k].length, 0);
  for (let more = true; lack > 0 && more;) {
    more = false;
    for (const shelf of Object.keys(need)) {
      if (lack <= 0) break;
      const b = (pool0[shelf] || []).find(x => !taken.has(x.isbn) && !taken.has(x.title)); if (!b) continue;
      out[shelf].push(b); taken.add(b.isbn); taken.add(b.title); lack--; more = true;
    }
  }
  for (const [shelf, n] of Object.entries(need)) console.log(`${shelf}（openBDの新刊）: ${out[shelf].length}冊 / 目安 ${n}冊${fresh ? '（今週分を再利用）' : ''}`);
  return out;
}
async function scanOpenbd(need) {
  const base = process.env.OPENBD_ENDPOINT || 'https://api.openbd.jp/v1/get';
  const cov = process.env.OPENBD_COVERAGE || 'https://api.openbd.jp/v1/coverage';
  const res = await fetch(cov); if (!res.ok) throw new Error(`coverage ${res.status}`);
  const all = (await res.json()).filter(s => /^9784\d{9}$/.test(s));
  const now = pubYm(today), d0 = new Date(today); d0.setMonth(d0.getMonth() - 60);
  const from = pubYm(d0.toISOString()), until = now + (now % 100 === 12 ? 89 : 1); // 5年前〜来月（新しい順に使う）
  const cand = {}; for (const k of Object.keys(need)) cand[k] = [];
  const totalNeed = Object.values(need).reduce((a, n) => a + n, 0);
  const enough = () => Object.values(cand).reduce((a, l) => a + l.length, 0) >= totalNeed * 1.3 && Object.entries(need).every(([k, n]) => cand[k].length >= Math.min(n, 230));
  // coverage の後ろ（新しく登録された本）から1000冊ずつ見る。最大で30万冊ぶん
  const seenTitle = new Set();
  for (let end = all.length, step = 0; end > 0 && step < 400 && !enough(); end -= 1000, step++) {
    const chunk = all.slice(Math.max(0, end - 1000), end);
    let arr = [];
    try {
      const r = await fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'isbn=' + chunk.join(',') });
      arr = r.ok ? await r.json() : [];
    } catch (e) { console.warn('openBD:', e.message); }
    for (const d of arr) {
      const sm = d?.summary; if (!sm || !sm.cover || !sm.title) continue;
      const ym = pubYm(sm.pubdate); if (ym < from || ym > until) continue;
      const shelf = shelfOfCcode(ccode(d)); if (!shelf || !cand[shelf]) continue;
      const title = clean(sm.title) + (clean(sm.volume) ? ' ' + clean(sm.volume) : '');
      const key = seriesKey(clean(sm.title)); // 同じシリーズの別巻は1冊だけ（タイトル末尾の巻数も外して比べる）
      if (NG.test(title + clean(sm.series)) || seenTitle.has(key)) continue;
      seenTitle.add(key);
      cand[shelf].push({ ym, sm, d });
    }
    await sleep(700);
  }
  // 棚ごとの冊数を決める。新刊が足りない棚の分は、余っている棚に回す
  const alloc = {}; let lack = 0;
  for (const [k, n] of Object.entries(need)) { alloc[k] = Math.min(n, cand[k].length); lack += n - alloc[k]; }
  for (let more = true; lack > 0 && more;) { more = false; for (const k of Object.keys(need)) if (lack > 0 && cand[k].length > alloc[k]) { alloc[k]++; lack--; more = true; } }
  const out = {};
  for (const [shelf] of Object.entries(need)) {
    const n = alloc[shelf], list = cand[shelf].sort((a, b) => b.ym - a.ym).slice(0, Math.ceil(n * 1.1) + 10);
    const books = await pool(list, async ({ sm, d }) => {
      const image = clean(sm.cover), color = await colorOf(image); if (!color) return null;
      const s13 = digits(sm.isbn), ym = pubYm(sm.pubdate); if (!validIsbn13(s13)) return null;
      return {
        title: clean(sm.title) + (clean(sm.volume) ? ' ' + clean(sm.volume) : ''),
        author: clean(sm.author).replace(/／著|\s*著$/g, '').replace(/,/g, '・'),
        desc: `${clean(sm.publisher)}・${Math.floor(ym / 100)}年${ym % 100}月刊。` + short(openbdText(d), 40), // 1000冊ぶんのデータが重くならないよう短く
        asin: isbn10(s13), image, color, isbn: s13,
      };
    });
    out[shelf] = books.filter(Boolean); // 余りは openbdFiller で足りない棚の穴埋めに使う
  }
  return out;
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
    let color = await colorOf(image);
    if (ok && !color) { const g = await googleCover(s13); if (g) { const c = await colorOf(g); if (c) { image = g; color = c; } } await sleep(300); }
    if (!color) image = '';
    const b = {
      title: clean(e.title) || clean(sm.title), author: clean(e.author) || clean(sm.author).replace(/／著|\s*著$/g, '').replace(/,/g, '・'),
      desc: short(e.desc || openbdText(d), 120) || [clean(sm.publisher) || clean(e.publisher), clean(e.note)].filter(Boolean).join('・'),
      asin: ok ? isbn10(s13) : '', image, color, isbn: ok ? s13 : '',
    };
    if (ok) cache[s13] = b;
    return b;
  }
  const books = {};
  for (const [shelf, list] of Object.entries(picks.shelves || {})) {
    books[shelf] = [];
    for (const p of list) books[shelf].push(await toBook(p));
    console.log(`${shelf}（店主の話題の本）: ${books[shelf].length}冊`);
  }
  const ranking = [];
  for (const p of picks.ranking || []) ranking.push(await toBook(p));
  // 足りない分を openBD の新刊で埋める（話題の本・ランキングの本とは重ならないように）
  const taken = new Set([...Object.values(books).flat(), ...ranking].flatMap(b => [b.isbn, b.title]).filter(Boolean));
  const need = {}; for (const s of PICKS_SHELVES) need[s.name] = Math.max(0, s.count - (books[s.name] || []).length);
  const filler = await openbdFiller(need, taken);
  for (const [shelf, list] of Object.entries(filler)) books[shelf] = [...(books[shelf] || []), ...list];
  // 棚の順番を shelves.mjs の並びにそろえる（店内の棚もこの順に並ぶ）
  const ordered = {}; for (const s of PICKS_SHELVES) if (books[s.name]?.length) ordered[s.name] = books[s.name];
  for (const [k, v] of Object.entries(books)) if (!ordered[k] && v.length) ordered[k] = v;
  writeData({ name: 'picks', updated: picks.updated || today, label: picks.label || '' }, ordered, ranking);
  console.log(`話題の本モード: ランキング ${ranking.length}冊 / リスト更新日 ${picks.updated}`);
}

if (RAKUTEN_APP_ID && RAKUTEN_ACCESS_KEY) await rakutenMode(); else await picksMode();
