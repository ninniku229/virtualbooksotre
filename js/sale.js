// Kindleセール・新刊の平台（平積み②。真ん中の「おすすめの平台」の左。場所は js/app.js の PLACES.sale）
// 中身は data/sale.js（window.SHOP_SALE）。期間は日本時間で判定し、過ぎたセールと本は自動で外れます。
// URL に ?sale=2026-12-01 のように付けると、その日の見え方を試せます。
// 価格は表示しません（Amazonの価格はAmazonのページで見てもらう）。表紙は店内で描いたイメージです。
(() => {
const K = window.KOMOREBI, DATA = window.SHOP_SALE;
if (!K || !DATA) return;
const TAG = ((window.SHOP_CONFIG || {}).associateTag || '').trim();
const withTag = u => { if (!TAG) return u; try { const x = new URL(u); x.searchParams.set('tag', TAG); return x.toString(); } catch (e) { return u; } };
const newUrl = k => withTag('https://www.amazon.co.jp/s?k=' + encodeURIComponent(k) + '&i=digital-text&s=date-desc-rank');

// 今日（日本時間）の 年-月-日
function today() {
  const q = new URLSearchParams(location.search).get('sale');
  if (/^\d{4}-\d\d-\d\d$/.test(q || '')) return q;
  return new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
}
const T = today(), live = x => (!x.from || x.from <= T) && (!x.until || x.until >= T);
const md = s => s ? (+s.slice(5, 7)) + '/' + (+s.slice(8, 10)) : '';
const events = (DATA.events || []).filter(e => e.url && live(e));
const COLS = ['#7a2e2a', '#1f2f4a', '#3d5a3a', '#b8603a', '#2f4a6b', '#5a4a7a'];
const books = (DATA.books || []).filter(b => b.title && live(b)).slice(0, 6).map((b, i) => ({
  t: b.title, a: b.author || '', asin: (b.asin || '').trim(), col: COLS[i % COLS.length],
  genre: 'Kindleセール' + (b.until ? '（' + md(b.until) + 'まで）' : ''), d: b.comment || '', sale: b.sale || '', until: b.until || '', saleItem: true,
}));
const genres = (DATA.newGenres || []).slice(0, 8);
K.extraItems.push(...books); // ?book=タイトル や 共有から開けるように

// 表紙（横書き。長い題名も折り返して入れる）
function wrap(g, s, maxW) { const out = []; let line = ''; for (const ch of s) { if (g.measureText(line + ch).width > maxW && line) { out.push(line); line = ch; } else line += ch; } if (line) out.push(line); return out; }
function cover(A, b) {
  return A.canvas(300, 420, (g, w, h) => {
    g.fillStyle = b.col; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e8c46a'; g.lineWidth = 3; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#d8423a'; g.fillRect(0, 34, w, 52);
    g.fillStyle = '#fff'; g.font = '700 30px "Zen Kaku Gothic New",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('SALE' + (b.until ? '　〜' + md(b.until) : ''), w / 2, 61);
    let size = 34, lines; do { g.font = `700 ${size}px "Shippori Mincho",serif`; lines = wrap(g, b.t, w - 60); size -= 2; } while (lines.length * size * 1.3 > 230 && size > 16);
    g.fillStyle = '#f6eedc'; lines.forEach((l, i) => g.fillText(l, w / 2, 120 + size * 0.7 + i * size * 1.3));
    if (b.a) { g.font = '400 20px "Zen Kaku Gothic New",sans-serif'; g.fillStyle = '#e8c46a'; g.fillText(b.a, w / 2, h - 44); }
  });
}
// 立て看板（会場・新着ジャンル）
function board(A, top, main, sub, bg, fg) {
  return A.canvas(256, 320, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(10, 10, w - 20, h - 20);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg;
    g.font = '700 26px "Zen Kaku Gothic New",sans-serif'; g.fillText(top, w / 2, 50);
    let size = 44, lines; do { g.font = `700 ${size}px "Shippori Mincho",serif`; lines = wrap(g, main, w - 40); size -= 2; } while (lines.length * size * 1.25 > 150 && size > 18);
    lines.forEach((l, i) => g.fillText(l, w / 2, 150 - (lines.length - 1) * size * 0.62 + i * size * 1.25));
    g.font = '400 22px "Zen Kaku Gothic New",sans-serif'; g.fillText(sub, w / 2, h - 50);
  });
}
function banner(A) {
  return A.canvas(1024, 300, (g, w, h) => {
    g.fillStyle = '#b8322a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f6d36a'; g.lineWidth = 6; g.strokeRect(18, 18, w - 36, h - 36);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#f6d36a'; g.font = '700 30px "Zen Kaku Gothic New",sans-serif'; g.fillText('Kindle', w / 2, 62);
    g.fillStyle = '#fff8ea'; g.font = '700 84px "Shippori Mincho",serif'; g.fillText('セール・新刊', w / 2, 150);
    g.fillStyle = '#f6d36a'; g.font = '400 34px "Zen Kaku Gothic New",sans-serif'; g.fillText('開催中のセールと新着の本　▶ 一覧を見る', w / 2, 236);
  });
}

function openList(A) {
  const esc = A.esc, a = (href, text, cls = 'sbtn dark') => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener sponsored">${esc(text)}</a>`;
  const bookLis = books.map(b => `<li><span class="sw" style="background:${esc(b.col)}"></span><span class="tt"><b>${esc(b.t)}</b><span>${esc(b.sale || 'セール')}${b.until ? '・' + esc(md(b.until)) + 'まで' : ''}${b.d ? '<br>店主のひとこと: ' + esc(b.d) : ''}</span></span><span class="acts"><button class="sbtn" data-sale="${books.indexOf(b)}">詳しく</button>${a(A.amazonUrl(b), 'Amazon')}</span></li>`).join('');
  const evLis = events.map(e => `<li><span class="tt"><b>${esc(e.name)}</b><span>${e.until ? esc(md(e.until)) + 'まで' : '開催中'}${e.note ? '・' + esc(e.note) : ''}</span></span><span class="acts">${a(withTag(e.url), '会場へ')}</span></li>`).join('');
  const gLis = genres.map(k => `<li><span class="tt"><b>${esc(k)}</b><span>Kindleストアの新しい順</span></span><span class="acts">${a(newUrl(k), '新着を見る')}</span></li>`).join('');
  A.openModal(`<h3>Kindle セール・新刊</h3><p class="lead">店主が選んだセール中の本と、Amazonのセール会場・新着のKindle本をまとめました。価格やセール期間は変わることがあるので、Amazonのページで確かめてください。</p>`
    + (books.length ? `<h4>店主が選んだセール中の本</h4><ul class="res">${bookLis}</ul>` : '')
    + (events.length ? `<h4>開催中のセール会場</h4><ul class="res">${evLis}</ul>` : '')
    + (genres.length ? `<h4>新着のKindle本</h4><ul class="res">${gLis}</ul>` : '')
    + `<p class="disc">${esc(A.DISC)}</p>`);
  document.querySelectorAll('[data-sale]').forEach(btn => btn.onclick = () => A.openPanel(books[+btn.dataset.sale]));
}

K.ready(A => {
  const {THREE, scene, put, box, tex, M, oak, oakD, block, feats, prop} = A;
  // 平台（平積み②）: 置き場所は js/app.js の PLACES.sale。幅2.4m、奥行き1.1m（左半分=セール、右半分=新着）
  const P = (A.PLACES || {}).sale || {x: -3.4, z: 1.6, w: 2.4, d: 1.1}, x = P.x, z = P.z, w = P.w, d = P.d, h = 0.75;
  put(scene, box(w, 0.05, d), oak, x, h, z); put(scene, box(w * 0.75, h, d * 0.6), oakD, x, h / 2, z);
  put(scene, box(w / 2 - 0.04, 0.012, d * 0.96), new THREE.MeshLambertMaterial({color: 0xb8322a}), x - w / 4, h + 0.031, z); // セール側に赤い布
  block(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 0);
  const open = () => openList(A), pageM = M(0xeee4cc), y = h + 0.06;
  // セールの本（平置き。手前から2列×3）
  books.forEach((b, i) => {
    const cx = x - w / 2 + 0.2 + (i % 3) * 0.4, cz = z + (i < 3 ? 0.32 : -0.04);
    const m = put(scene, box(0.25, 0.035, 0.35), [pageM, pageM, new THREE.MeshLambertMaterial({map: tex(cover(A, b))}), pageM, pageM, pageM], cx, y, cz);
    m.rotation.y = (Math.random() - 0.5) * 0.16; m.userData = {bk: b, flat: true, y0: y, table: 'セールの平台'}; feats.push(m);
  });
  // 立て看板（小さなイーゼル）。rot=0 で手前（入口側）を向く
  const stand = (cnv, sx, sz, rot) => {
    const g = new THREE.Group(), mat = new THREE.MeshLambertMaterial({map: tex(cnv)});
    put(g, box(0.3, 0.375, 0.012), [oakD, oakD, oakD, oakD, mat, oakD], 0, 0.21, 0).rotation.x = -0.16;
    put(g, box(0.02, 0.34, 0.02), oakD, 0, 0.17, -0.1).rotation.x = 0.35;
    g.position.set(sx, h + 0.025, sz); g.rotation.y = rot; scene.add(g); prop(g, open);
  };
  // セール会場の看板: セール側のいちばん奥に、手前向きで3枚まで
  events.slice(0, 3).forEach((e, i) => stand(board(A, 'セール会場', e.name, e.until ? md(e.until) + 'まで ▶' : '開催中 ▶', '#7a2e2a', '#f6d36a'), x - w / 2 + 0.2 + i * 0.4, z - 0.4, 0));
  // 新着側: ジャンルの看板。手前の列は入口側、奥の列は階段側を向く（両側から見える平台）
  genres.slice(0, 6).forEach((k, i) => stand(board(A, '新着Kindle本', k, '新しい順 ▶', '#f4f0e6', '#2f4a3a'), x + 0.2 + (i % 3) * 0.4, z + (i < 3 ? 0.22 : -0.22), i < 3 ? 0 : Math.PI));
  // 天井から下げた看板（両面）。クリックで一覧
  const bm = new THREE.MeshLambertMaterial({map: tex(banner(A))}), bn = new THREE.Group();
  put(bn, box(1.9, 0.56, 0.03), [oakD, oakD, oakD, oakD, bm, bm], 0, 0, 0);
  [-0.8, 0.8].forEach(dx => put(bn, new THREE.CylinderGeometry(0.006, 0.006, 1.6), M(0x4a4038), dx, 1.08, 0));
  bn.position.set(x, 2.35, z); scene.add(bn); prop(bn, open);
  K.sale = {books, events, genres, open};
});
})();
