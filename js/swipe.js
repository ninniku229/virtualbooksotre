// こもれび書店（スワイプ版）
// 本を1冊ずつ「気になる / いまいち / すごく読みたい」で振り分けると、好みに合う本をおすすめする。
// すべてブラウザの中だけで計算する（サーバーなし・ライブラリなし）。振り分けた結果はこの端末のlocalStorageにだけ保存。
(() => {
'use strict';
const GOAL = 20;            // まずは20冊でおすすめを出す（あとから10冊ずつ追加できる）
const MIN_SEE = 5;          // 5冊振り分けたら途中でもおすすめを見られる
const SAVE_KEY = 'komorebi-swipe';
const CFG = window.SHOP_CONFIG || {};
const TAG = (CFG.associateTag || '').trim();
const DISC = CFG.disclosure || 'Amazonのアソシエイトとして、当サイトは適格販売により収入を得ています。';
const SRC = window.SHOP_SOURCE || {};
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

// ---- 本のデータ（data/books.js）を1冊ずつの形にする ----
const BOOKS = [], SERIES = new Set();
// 同じシリーズの別巻（「〇〇 1」「〇〇 2」…）は最初の1冊だけ使う
const seriesKey = t => String(t).normalize('NFKC').trim().replace(/(\s+(第?\d+巻?|[上中下]巻?)|\s*[(][上中下\d]+[)]|第\d+巻)+$/, '').trim();
for (const [genre, list] of Object.entries(window.SHOP_BOOKS || {})) for (const b of list) {
  if (!b.title) continue;
  const sk = seriesKey(b.title); if (SERIES.has(sk)) continue; SERIES.add(sk);
  const desc = String(b.desc || '');
  // 新刊のdescは「出版社・2026年7月刊。紹介文…」の形。出版社と刊行月は小さく、紹介文を本文に
  const m = desc.match(/^(.*?)・(\d{4})年(\d{1,2})月刊。(.*)$/);
  BOOKS.push({
    id: b.isbn || b.asin || b.title, t: b.title, a: b.author || '', genre, img: b.image || '', col: b.color || '#7a4a2c',
    asin: b.asin || '', url: b.url || '', isbn: b.isbn || '',
    body: m ? m[4].trim() : desc, meta: m ? `${m[1]}・${m[2]}年${m[3]}月刊` : '',
    hot: !m, // 店主が選んだ話題の本（新刊の自動収集ではない本）
  });
}
const BY_ID = new Map(BOOKS.map(b => [b.id, b]));
const GENRES = [...new Set(BOOKS.map(b => b.genre))];

// 購入リンク: 楽天のデータから来た本は楽天ブックス（楽天の規約）、それ以外はAmazon（アソシエイトID付き）
const amazon = b => b.asin ? 'https://www.amazon.co.jp/dp/' + encodeURIComponent(b.asin) + (TAG ? '?tag=' + encodeURIComponent(TAG) : '')
  : 'https://www.amazon.co.jp/s?k=' + encodeURIComponent(b.t + ' ' + b.a) + '&i=stripbooks' + (TAG ? '&tag=' + encodeURIComponent(TAG) : '');
const buyUrl = b => b.url || amazon(b);
const buyLabel = b => b.url ? '楽天ブックスで見る' : 'Amazonで見る';

// ---- 似ている本を探すための「ことばの指紋」（タイトルと紹介文の2文字ずつの組） ----
const DF = new Map();
const grams = s => { const t = String(s).replace(/[\s　、。・！？!?,.「」『』（）()…―ー\-:："'“”［］\[\]【】〜~／\/0-9０-９]+/g, '|'); const out = new Set(); for (let i = 0; i < t.length - 1; i++) { const g = t.slice(i, i + 2); if (!g.includes('|')) out.add(g); } return out; };
for (const b of BOOKS) { b.g = grams(b.t + '|' + b.t + '|' + b.body); for (const g of b.g) DF.set(g, (DF.get(g) || 0) + 1); }
for (const b of BOOKS) { // よく出ることば（「この」「する」など）は軽く、珍しいことばは重く
  const v = new Map(); let n = 0;
  for (const g of b.g) { const df = DF.get(g); if (df < 2 || df > 120) continue; const w = Math.log(BOOKS.length / df); v.set(g, w); n += w * w; }
  n = Math.sqrt(n) || 1; for (const [g, w] of v) v.set(g, w / n); b.v = v; delete b.g;
}
const dot = (a, b) => { if (a.size > b.size) [a, b] = [b, a]; let s = 0; for (const [g, w] of a) { const x = b.get(g); if (x) s += w * x; } return s; };

// ---- 好みの記録 ----
const W = {like: 1, super: 2, nope: -0.7};
let hist = []; // [{id, v:'like'|'nope'|'super'}]
let goal = GOAL;
try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (s && Array.isArray(s.hist)) { hist = s.hist.filter(h => BY_ID.has(h.id) && W[h.v] != null); goal = Math.max(GOAL, s.goal || GOAL); } } catch (e) {}
const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify({hist, goal})); } catch (e) {} };

function model() {
  const pos = {}, neg = {}, au = {}, prof = new Map(); let likes = 0;
  for (const g of GENRES) { pos[g] = 0; neg[g] = 0; }
  for (const h of hist) {
    const b = BY_ID.get(h.id), w = W[h.v];
    if (w > 0) { pos[b.genre] += w; likes++; if (b.a) au[b.a] = (au[b.a] || 0) + w; } else neg[b.genre] += 1;
    for (const [g, x] of b.v) prof.set(g, (prof.get(g) || 0) + x * w);
  }
  let n = 0; for (const [g, x] of prof) { if (x <= 0) prof.delete(g); else n += x * x; }
  n = Math.sqrt(n) || 1; for (const [g, x] of prof) prof.set(g, x / n);
  // ジャンルの好み（0〜1）。最初はどれも0.5。気になる本が多いジャンルほど1に近づく
  const pref = {}, spread = {};
  for (const g of GENRES) { const a = 1 + pos[g], c = 1 + neg[g]; pref[g] = a / (a + c); spread[g] = Math.sqrt(a * c / ((a + c) ** 2 * (a + c + 1))); }
  return {pref, spread, au, prof, likes, pos};
}
const seen = () => new Set(hist.map(h => h.id));
const randn = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

// 次に見せる本: 好きそうなジャンルを中心に、まだ試していないジャンルもときどき混ぜる
function nextBook(skip = new Set()) {
  const M = model(), S = seen(), n = hist.length;
  const recent = hist.slice(-2).map(h => BY_ID.get(h.id).genre);
  let best = null, bs = -1e9;
  for (const b of BOOKS) {
    if (S.has(b.id) || skip.has(b.id)) continue;
    let s = M.pref[b.genre] + randn() * M.spread[b.genre] * 1.2; // 好みの見込み（自信がないジャンルほど大きくゆらす）
    if (M.likes) s += 0.6 * dot(M.prof, b.v);
    if (M.au[b.a]) s += 0.3;
    s += b.hot ? (n < 10 ? 0.45 : 0.15) : 0; // 最初は知っている本が多い方が選びやすい
    if (!b.body) s -= 0.2;
    if (recent.includes(b.genre)) s -= recent[0] === recent[1] ? 0.6 : 0.2; // 同じジャンルが続きすぎないように
    s += Math.random() * 0.12;
    if (s > bs) { bs = s; best = b; }
  }
  return best;
}

// おすすめ: 振り分けていない本から、ジャンル・似た本・著者の好みで点数をつける
function recommend(k = 8) {
  const M = model(), S = seen();
  const liked = hist.filter(h => W[h.v] > 0).map(h => BY_ID.get(h.id));
  const scored = [];
  for (const b of BOOKS) {
    if (S.has(b.id)) continue;
    const sim = M.likes ? dot(M.prof, b.v) : 0;
    let s = M.pref[b.genre] * 1.6 + sim * 1.2 + (M.au[b.a] ? 0.5 : 0) + (b.hot ? 0.3 : 0) + (b.body ? 0 : -0.3);
    scored.push([s, b, sim]);
  }
  scored.sort((x, y) => y[0] - x[0]);
  const out = [], per = {};
  for (const [s, b, sim] of scored) {
    if ((per[b.genre] || 0) >= 3 || (b.a && per['@' + b.a])) continue; // 同じジャンル・同じ著者ばかりにならないように
    per[b.genre] = (per[b.genre] || 0) + 1; if (b.a) per['@' + b.a] = 1;
    // おすすめの理由
    let why = '';
    if (M.au[b.a]) why = `${b.a.split(/[ \u3000／・]/)[0]}の本が気になったあなたに`;
    else {
      let top = null, ts = 0.12; for (const l of liked) { const x = dot(l.v, b.v); if (x > ts) { ts = x; top = l; } }
      why = top ? `『${top.t}』が気になったあなたに` : M.pos[b.genre] > 0 ? `${b.genre}が好きなあなたに` : `お店で話題の一冊（${b.genre}）`;
    }
    out.push({b, why});
    if (out.length >= k) break;
  }
  return out;
}

// ---- 表紙 ----
function genCover(b) { // 表紙がない本は、色とタイトルでイメージを作る
  const n = parseInt((b.col || '#7a4a2c').slice(1), 16), light = ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150;
  return `<div class="gen" style="background:${esc(b.col)};color:${light ? '#2b2118' : '#f6eedc'}" role="img" aria-label="${esc(b.t)}の表紙（イメージ）"><span>${esc(b.t.slice(0, 24))}</span><small>${esc(b.a.slice(0, 16))}</small></div>`;
}
function coverHTML(b) {
  if (!b.img) return genCover(b);
  return `<img src="${esc(b.img)}" alt="${esc(b.t)}の表紙" decoding="async" referrerpolicy="no-referrer" data-gen="${esc(b.id)}">`;
}
document.addEventListener('error', e => { const im = e.target; if (im.tagName === 'IMG' && im.dataset.gen) { const b = BY_ID.get(im.dataset.gen); if (b) im.outerHTML = genCover(b); } }, true);
// Googleブックスの「画像なし」は小さな画像で返ってくるので、それもイメージに差しかえる
document.addEventListener('load', e => { const im = e.target; if (im.tagName === 'IMG' && im.dataset.gen && im.naturalWidth && im.naturalWidth < 20) { const b = BY_ID.get(im.dataset.gen); if (b) im.outerHTML = genCover(b); } }, true);
const preload = b => { if (b && b.img) { const i = new Image(); i.referrerPolicy = 'no-referrer'; i.src = b.img; } };

// ---- カード ----
const stack = $('stack');
let cur = null, nxt = null;
function cardHTML(b) {
  return `<div class="cv">${coverHTML(b)}</div>
  <div class="info">
    <h2>${esc(b.t)}</h2>
    <div class="au">${esc(b.a || '著者不明')}</div>
    <span class="tag">${esc(b.genre)}</span>${b.hot ? '<span class="tag hot">話題の本</span>' : ''}
    ${b.body ? `<p class="ds">${esc(b.body)}</p>` : ''}
    <div class="meta"><span>${esc(b.meta)}</span><a href="${esc(buyUrl(b))}" target="_blank" rel="noopener sponsored">${buyLabel(b)} ›</a></div>
  </div>
  <div class="stamp like">気になる</div><div class="stamp nope">いまいち</div><div class="stamp super">すごく読みたい</div>`;
}
function makeCard(b, back) {
  const el = document.createElement('article'); el.className = 'cardx' + (back ? ' back' : ''); el.innerHTML = cardHTML(b); el.dataset.id = b.id;
  el.setAttribute('aria-label', `${b.t}（${b.a}）`);
  return el;
}
function render() {
  stack.innerHTML = '';
  if (!cur) cur = nextBook();
  if (!cur) { stack.innerHTML = '<div class="empty">お店の本をぜんぶ見ました。<br>おすすめを見てみましょう。</div>'; syncUI(); return; }
  nxt = nextBook(new Set([cur.id]));
  if (nxt) stack.appendChild(makeCard(nxt, true));
  const el = makeCard(cur, false); stack.appendChild(el); bindDrag(el);
  preload(nxt);
  syncUI();
}
function syncUI() {
  const n = hist.length;
  $('pt').textContent = `${Math.min(n, goal)} / ${goal}`;
  $('pb').style.width = Math.min(100, n / goal * 100) + '%';
  $('see').disabled = n < MIN_SEE;
  $('undo').disabled = !n;
  ['bno', 'bok', 'bsp'].forEach(id => $(id).disabled = !cur);
}

// 振り分ける
let busy = false;
function decide(v) {
  if (!cur || busy) return;
  const el = stack.querySelector('.cardx:not(.back)'); busy = true;
  const dx = v === 'like' ? 1 : v === 'nope' ? -1 : 0, dy = v === 'super' ? -1 : 0;
  if (el) {
    el.classList.remove('snap'); el.classList.add('fly');
    el.querySelector('.stamp.' + v).style.opacity = 1;
    el.style.transform = `translate(${dx * innerWidth * 1.1}px, ${dy * innerHeight}px) rotate(${dx * 24}deg)`;
    el.style.opacity = 0;
  }
  hist.push({id: cur.id, v}); save(); hideHint();
  setTimeout(() => {
    busy = false; cur = null;
    if (hist.length === goal) { render(); showResult(true); return; }
    // 次のカード: 奥のカードはそのままの本を使う（見えていた本が急に変わらないように）
    cur = nxt && !seen().has(nxt.id) ? nxt : null; render();
  }, 260);
}
function undo() {
  if (!hist.length || busy) return;
  const h = hist.pop(); save(); cur = BY_ID.get(h.id); render();
}

// 指・マウスでスワイプ
function bindDrag(el) {
  let sx = 0, sy = 0, dx = 0, dy = 0, id = null, t0 = 0, moved = false;
  const st = {like: el.querySelector('.stamp.like'), nope: el.querySelector('.stamp.nope'), super: el.querySelector('.stamp.super')};
  el.addEventListener('pointerdown', e => {
    if (e.target.closest('a') || busy) return;
    id = e.pointerId; sx = e.clientX; sy = e.clientY; dx = dy = 0; t0 = performance.now(); moved = false;
    el.setPointerCapture(id); el.classList.remove('snap'); el.style.cursor = 'grabbing';
  });
  el.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    dx = e.clientX - sx; dy = e.clientY - sy; if (Math.hypot(dx, dy) > 6) moved = true;
    el.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 18}deg)`;
    const up = -dy > Math.abs(dx) * 1.2;
    st.like.style.opacity = up ? 0 : Math.max(0, Math.min(1, dx / 90));
    st.nope.style.opacity = up ? 0 : Math.max(0, Math.min(1, -dx / 90));
    st.super.style.opacity = up ? Math.max(0, Math.min(1, -dy / 110)) : 0;
  });
  const end = e => {
    if (e.pointerId !== id) return; id = null; el.style.cursor = '';
    const dt = Math.max(1, performance.now() - t0), vx = dx / dt;
    const up = -dy > Math.abs(dx) * 1.2;
    if (up && -dy > 110) return decide('super');
    if (dx > 100 || (vx > 0.6 && dx > 40)) return decide('like');
    if (dx < -100 || (vx < -0.6 && dx < -40)) return decide('nope');
    el.classList.add('snap'); el.style.transform = ''; Object.values(st).forEach(s => s.style.opacity = 0);
    if (!moved && e.type === 'pointerup') el.classList.toggle('more'); // タップで紹介文をぜんぶ読む
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}

// ---- 結果 ----
function showResult(done) {
  const M = model(), recs = recommend(8);
  const liked = hist.filter(h => W[h.v] > 0).sort((a, b) => W[b.v] - W[a.v]).map(h => BY_ID.get(h.id));
  const favs = GENRES.filter(g => M.pos[g] > 0).sort((a, b) => M.pref[b] - M.pref[a] || M.pos[b] - M.pos[a]).slice(0, 4);
  const notFor = GENRES.filter(g => M.pref[g] < 0.34).slice(0, 3);
  const recHTML = recs.map((r, i) => `<div class="rec${i === 0 ? ' top' : ''}"><div class="ci">${coverHTML(r.b)}</div><div class="bd">
    <p class="why">${i === 0 ? 'いちばんのおすすめ ・ ' : ''}${esc(r.why)}</p><h3>${esc(r.b.t)}</h3><div class="au">${esc(r.b.a)}・${esc(r.b.genre)}</div>
    ${r.b.body ? `<p class="ds">${esc(r.b.body)}</p>` : ''}
    <a class="buy" href="${esc(buyUrl(r.b))}" target="_blank" rel="noopener sponsored">${buyLabel(r.b)}</a></div></div>`).join('');
  const likedHTML = liked.length ? `<h4>気になった本（${liked.length}冊）</h4><ul class="mini">${liked.map(b => `<li>${b.img ? `<img src="${esc(b.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="sw" style="background:${esc(b.col)}"></span>`}<span class="tt">${esc(b.t)}<span>${esc(b.a)}</span></span><a href="${esc(buyUrl(b))}" target="_blank" rel="noopener sponsored">${b.url ? '楽天' : 'Amazon'} ›</a></li>`).join('')}</ul>` : '';
  $('rbody').innerHTML = `
    <h2>${M.likes ? 'あなたへのおすすめ' : 'まだ好みがわかりません'}</h2>
    <p class="lead">${M.likes ? `${hist.length}冊の振り分けから選びました。${done ? '' : 'もっと振り分けると、さらに好みに近づきます。'}` : '「気になる」の本が1冊もないので、お店の話題の本から選びました。'}</p>
    ${favs.length ? `<div class="taste">${favs.map(g => `<span>${esc(g)}</span>`).join('')}${notFor.map(g => `<span class="l">${esc(g)}は控えめ</span>`).join('')}</div>` : ''}
    ${recHTML}
    ${likedHTML}
    <div class="row"><button class="dark" id="more10">もう10冊スワイプする</button><button id="back">スワイプに戻る</button><button id="reset">はじめからやり直す</button></div>
    <p class="disc">${esc(DISC)}${SRC.name === 'rakuten' ? ' <a href="https://developers.rakuten.com/" target="_blank" rel="noopener">Supported by Rakuten Developers</a>' : ''}<br>本の紹介文は版元ドットコム（openBD）と店主によるものです。 <a href="about.html">このサイトについて</a></p>`;
  $('result').classList.add('open'); $('result').scrollTop = 0;
  $('more10').onclick = () => { goal = Math.max(goal, hist.length) + 10; save(); closeResult(); };
  $('back').onclick = closeResult;
  $('reset').onclick = () => { hist = []; goal = GOAL; save(); cur = null; closeResult(); };
}
function closeResult() { $('result').classList.remove('open'); render(); }

// ---- 操作 ----
$('bok').onclick = () => decide('like');
$('bno').onclick = () => decide('nope');
$('bsp').onclick = () => decide('super');
$('undo').onclick = undo;
$('see').onclick = () => showResult(hist.length >= goal);
addEventListener('keydown', e => {
  if ($('result').classList.contains('open')) { if (e.key === 'Escape') closeResult(); return; }
  if (e.key === 'ArrowRight') decide('like'); else if (e.key === 'ArrowLeft') decide('nope'); else if (e.key === 'ArrowUp') { e.preventDefault(); decide('super'); } else if (e.key === 'z' || e.key === 'Backspace') undo();
});

// はじめての人へのヒント
let hintEl = null;
function hideHint() { if (hintEl) { hintEl.style.opacity = 0; setTimeout(() => hintEl && hintEl.remove(), 500); hintEl = null; } }
render();
if (!hist.length) { hintEl = document.createElement('div'); hintEl.className = 'hint'; hintEl.textContent = '右へ＝気になる ・ 左へ＝いまいち ・ 上へ＝すごく'; stack.appendChild(hintEl); }
})();
