// こもれび書店の追加機能: 試し読みコーナー・書店員の気分診断・店主の手書きPOP
// 店の本体（js/app.js）が用意した KOMOREBI.ready(api => …) を使って、店内に物を置いたりボタンを足したりします。
// 本の購入リンクは、楽天のデータから来た本（url あり）は楽天ブックスへ、それ以外は Amazon へ（app.js と同じ決まり）。
(() => {
const K = window.KOMOREBI; if (!K) return;
const SRC = window.SHOP_SOURCE || {}, RAKUTEN = SRC.name === 'rakuten';
const POP = window.SHOP_POP || {}, MOOD = window.SHOP_MOOD || {moods: []}, TLIST = window.SHOP_TACHIYOMI_LIST || [];
const HAND = '"Yomogi","Zen Kaku Gothic New",sans-serif';
let A = null; // 店の本体の道具（ready で受け取る）

// ---- 共通 ----
const norm = s => String(s).replace(/[\s　]/g, '').replace(/鷗/g, '鴎');
const TBOOKS = TLIST.map(x => ({key: x.shop || x.title, author: x.author}));
const tFind = t => TBOOKS.find(x => norm(x.key) === norm(t));
const buyUrl = b => b.url || A.amazonUrl(b);
const buyLabel = b => b.url ? '楽天ブックスで見る' : 'AmazonでKindle版を見る';
function rakutenSearch(q) {
  const u = 'https://books.rakuten.co.jp/search?sitem=' + encodeURIComponent(q);
  return SRC.affiliateId ? 'https://hb.afl.rakuten.co.jp/hgc/' + encodeURIComponent(SRC.affiliateId) + '/?pc=' + encodeURIComponent(u) + '&m=' + encodeURIComponent(u) : u;
}
// 店の棚にあればその本の販売ページ、なければネット書店の検索
function shopLink(t, a) {
  const b = A.ALL.find(x => norm(x.t) === norm(t));
  if (b) return {href: buyUrl(b), label: buyLabel(b)};
  return RAKUTEN ? {href: rakutenSearch(t + ' ' + a), label: '楽天ブックスで探す'} : {href: A.kindleSearch(t + ' ' + a), label: 'AmazonでKindle版を探す'};
}
const coverSrc = b => b.img || A.coverCanvas(b, b.col).toDataURL();
const rankOf = t => A.RANKING.findIndex(r => r.t === t);
const trim = (s, n) => { s = String(s || '').split(/(?<=。)/)[0]; return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const disc = () => `<p class="disc">${A.esc(A.DISC)}</p>`;

// 手書き風の文字（Google Fonts の Yomogi）
const fontLink = document.createElement('link'); fontLink.rel = 'stylesheet'; fontLink.href = 'https://fonts.googleapis.com/css2?family=Yomogi&display=swap'; const fontReady = new Promise(r => { fontLink.onload = fontLink.onerror = r; setTimeout(r, 2500); }); document.head.appendChild(fontLink);

const css = document.createElement('style');
css.textContent = `
.card:has(.rd){width:min(880px,100%)}
.rd .tate{writing-mode:vertical-rl;width:100%;height:min(56vh,520px);overflow-x:auto;overflow-y:hidden;margin:6px 0 4px;padding:20px 18px;background:#fffdf7;border:1px solid #ece2d2;border-radius:10px;font:500 18px/2 "Shippori Mincho",serif;color:#2b2118}
.rd .tate:focus-visible{outline:3px solid #4a8bb0;outline-offset:2px}
.rd .tate p{margin:0}
.rd .tate p.gap{margin-left:1em}
.rd .tate .end{margin-right:1.5em;color:#9a7a5a;font-size:15px}
.rd rt{font-size:.5em}
.rd .swipe{font-size:13px;color:#6e5c48;margin:0 0 8px}
.tlist{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;list-style:none;padding:0;margin:12px 0 0}
.tlist button{width:100%;min-height:60px;padding:8px 12px;border:1px solid #dccab0;border-radius:10px;background:#fff;text-align:left;font:700 15px "Shippori Mincho",serif;color:#2b2118;cursor:pointer}
.tlist button span{display:block;font:400 12px "Zen Kaku Gothic New",sans-serif;color:#6e5c48}
.tlist button:hover{background:#f6efe2}
.tlist button:focus-visible,.mood-q button:focus-visible{outline:3px solid #4a8bb0;outline-offset:2px}
.mood-q{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px;margin-top:6px}
.mood-q button{min-height:52px;padding:8px 12px;border:1px solid #dccab0;border-radius:12px;background:#fff;font:700 15px "Zen Kaku Gothic New",sans-serif;color:#2b2118;cursor:pointer}
.mood-q button:hover{background:#f6efe2}
.say{display:flex;gap:10px;align-items:flex-start;margin:0 0 12px}
.say i{flex:none;width:36px;height:36px;border-radius:50%;background:#3d5a3a;color:#fbf6ec;display:grid;place-items:center;font:700 13px "Zen Kaku Gothic New",sans-serif;font-style:normal}
.say p{margin:0;padding:8px 12px;background:#fff;border:1px solid #ece2d2;border-radius:4px 12px 12px 12px}
.mres{display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap}
.mres img{width:110px;height:154px;border-radius:3px;box-shadow:0 10px 26px rgba(40,25,10,.3);flex:none;object-fit:cover}
.mres .mt{flex:1 1 220px}
.mres b{font:700 22px/1.3 "Shippori Mincho",serif}
.mres .lead{margin:2px 0 8px}
.pop{position:relative;margin:14px 2px 4px;padding:12px 14px 10px;background:#fffbe9;border:1px solid #eadcae;border-radius:3px;transform:rotate(-1.2deg);box-shadow:0 4px 10px rgba(80,60,20,.12);font:400 17px/1.6 ${HAND};color:#3a2a1a}
.pop::before{content:"";position:absolute;top:-9px;left:50%;width:64px;height:18px;margin-left:-32px;background:rgba(216,120,90,.55);transform:rotate(2deg)}
.pop small{display:block;font:700 12px "Zen Kaku Gothic New",sans-serif;color:#b0432f;letter-spacing:.08em}
#ptry{width:100%;margin-top:10px}
@media(max-width:600px){.rd .tate{height:58vh;font-size:17px}}
`;
document.head.appendChild(css);

// ---- 試し読みコーナー ----
let tLoad = null;
function loadText() {
  if (!tLoad) tLoad = new Promise(res => { const s = document.createElement('script'); s.src = 'data/tachiyomi.js'; s.onload = () => res(window.SHOP_TACHIYOMI || {}); s.onerror = () => res({}); document.head.appendChild(s); });
  return tLoad;
}
function openCorner() {
  loadText();
  A.openModal(`<h3>試し読みコーナー</h3><p class="lead">ソファでひと休みしながら、青空文庫の名作を冒頭から読めます。続きは青空文庫で無料で読めます。</p>
    <ul class="tlist">${TBOOKS.map((b, i) => `<li><button data-ti="${i}">${A.esc(b.key)}<span>${A.esc(b.author)}</span></button></li>`).join('')}</ul>
    <p class="disc">本文は<a href="https://www.aozora.gr.jp/" target="_blank" rel="noopener" style="color:inherit">青空文庫</a>より（著作権の切れた作品です）。</p>`);
  A.$('mbody').querySelectorAll('[data-ti]').forEach(el => el.addEventListener('click', () => openRead(TBOOKS[+el.dataset.ti].key)));
}
const SAFE = p => p.replace(/<(?!\/?(ruby|rp|rt)>)[^>]*>/g, '');
function openRead(key) {
  const tb = tFind(key) || {key, author: ''};
  A.openModal(`<div class="rd"><h3>『${A.esc(tb.key)}』</h3><p class="lead">${A.esc(tb.author)} ・ 試し読み</p><p class="swipe">右から左へ読み進めます（横にスクロール）。</p><div class="tate" id="tate" tabindex="0">本をひらいています…</div><div id="tfoot"></div></div>`);
  const tate = A.$('tate'); if (K.page) K.page();
  tate.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { tate.scrollLeft -= e.deltaY; e.preventDefault(); } }, {passive: false});
  loadText().then(all => {
    if (!A.$('tate')) return; // もう閉じた
    const d = all[tb.key], shop = shopLink(tb.key, tb.author);
    const shopA = `<a class="sbtn${d && d.more ? '' : ' dark'}" href="${A.esc(shop.href)}" target="_blank" rel="noopener sponsored">${shop.label}</a>`;
    const back = '<button class="sbtn" id="tback">ほかの本を選ぶ</button>';
    if (!d) {
      tate.innerHTML = '<p>この本の本文はまだ準備中です。</p><p>青空文庫で読むことができます。</p>';
      A.$('tfoot').innerHTML = `<div class="acts" style="margin-top:12px"><a class="sbtn dark" href="https://www.aozora.gr.jp/" target="_blank" rel="noopener">青空文庫へ</a>${shopA}${back}</div>${disc()}`;
    } else {
      tate.innerHTML = d.paras.map(p => p ? `<p>${SAFE(p)}</p>` : '<p class="gap"></p>').join('') + `<p class="end">${d.more ? '（試し読みはここまで。続きは青空文庫で）' : '（おわり）'}</p>`;
      A.$('tfoot').innerHTML = `<div class="acts" style="margin-top:12px">${d.more ? `<a class="sbtn dark" href="${A.esc(d.card)}" target="_blank" rel="noopener">続きを青空文庫で読む（無料）</a>` : ''}${shopA}${back}</div>
        <p class="disc">出典：<a href="${A.esc(d.card)}" target="_blank" rel="noopener" style="color:inherit">青空文庫「${A.esc(d.title)}」</a>${d.credit ? '　' + A.esc(d.credit) : ''}</p>${disc()}`;
    }
    A.$('tback').addEventListener('click', openCorner);
    tate.focus({preventScroll: true});
  });
}
function cornerSign() {
  return A.canvas(512, 680, (g, w, h) => {
    g.fillStyle = '#2f3a2c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9a86a'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#f6eedc'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 76px "Shippori Mincho",serif`; g.fillText('試し読み', w / 2, 130); g.fillText('コーナー', w / 2, 220);
    g.fillStyle = '#c9a86a'; g.fillRect(90, 286, w - 180, 3);
    g.fillStyle = '#e8dcc0'; g.font = `400 34px ${HAND}`;
    ['名作の書き出しを', 'ソファでどうぞ', '（青空文庫より）'].forEach((s, i) => g.fillText(s, w / 2, 350 + i * 56));
    g.fillStyle = '#f2c86a'; g.font = `700 32px "Zen Kaku Gothic New",sans-serif`; g.fillText('▶ ここをクリック', w / 2, 590);
  });
}
function corner() {
  const {THREE, scene, put, box, tex, M, oakD, block, prop} = A;
  // 立て看板（ボックス席の手前。場所は js/app.js の PLACES.corner）
  const C = (A.PLACES || {}).corner || {easel: [6.9, -6.9, -0.93], stack: [7.8, 0, -9.6]};
  const easel = new THREE.Group(), [x, z, ry] = C.easel;
  const board = put(easel, box(0.84, 1.12, 0.04), [oakD, oakD, oakD, oakD, new THREE.MeshLambertMaterial({map: tex(cornerSign())}), oakD], 0, 0.95, 0);
  board.rotation.x = -0.12;
  [-0.36, 0.36].forEach(dx => { const l = put(easel, box(0.05, 1.5, 0.05), oakD, dx, 0.72, -0.08); l.rotation.x = -0.12; });
  const back = put(easel, box(0.05, 1.4, 0.05), oakD, 0, 0.68, -0.32); back.rotation.x = 0.35;
  easel.position.set(x, 0, z); easel.rotation.y = ry; scene.add(easel); block(x - 0.4, x + 0.4, z - 0.4, z + 0.4, 0); prop(easel, openCorner);
  // ソファの間のテーブルに、ひらいた本と本の山
  const stack = new THREE.Group(), cols = [0x7a2e2a, 0x2f4a6b, 0x3d5a3a, 0xc9b48a];
  cols.forEach((c, i) => { const b = put(stack, box(0.26 - i * 0.01, 0.045, 0.36 - i * 0.012), M(c), 0.12, 0.5 + i * 0.046, -0.12); b.rotation.y = (i % 2 ? 0.12 : -0.08); });
  const pg = M(0xfaf4e4);
  [-1, 1].forEach(s => { const p = put(stack, box(0.2, 0.012, 0.28), pg, -0.12 + s * 0.1, 0.483, 0.16); p.rotation.z = s * -0.06; });
  stack.position.set(...C.stack); scene.add(stack); prop(stack, openCorner);
}

// ---- 書店員の気分診断 ----
const say = text => `<div class="say"><i>店員</i><p>${A.esc(text)}</p></div>`;
function openMood() {
  A.openModal(`<h3>本の気分診断</h3>${say('いらっしゃいませ。今のお気持ちに近いものはどれですか？')}<div class="mood-q">${MOOD.moods.map((m, i) => `<button data-mood="${i}">${A.esc(m.label)}</button>`).join('')}</div>`);
  A.$('mbody').querySelectorAll('[data-mood]').forEach(el => el.addEventListener('click', () => moodLength(MOOD.moods[+el.dataset.mood])));
}
function moodLength(m) {
  A.openModal(`<h3>本の気分診断</h3>${say('かしこまりました。どのくらい読みたい気分ですか？')}<div class="mood-q"><button data-len="short">短い話をさくっと</button><button data-len="long">長い話にじっくり</button><button data-len="any">どちらでも</button></div>`);
  A.$('mbody').querySelectorAll('[data-len]').forEach(el => el.addEventListener('click', () => moodResult(m, el.dataset.len)));
}
function moodPick(m, len) {
  const S = new Set(MOOD.short || []), L = new Set(MOOD.long || []);
  return A.ALL.map(b => {
    let s = 0;
    if ((m.titles || []).includes(b.t)) s += 3;
    if ((m.genres || []).some(k => b.genre.includes(k))) s += 2;
    if (len === 'short') s += S.has(b.t) ? 1.5 : L.has(b.t) ? -1 : 0;
    if (len === 'long') s += L.has(b.t) ? 1.5 : S.has(b.t) ? -1 : 0;
    if (A.spots[b.genre]) s += 0.3; // 棚まで案内できる本を少し優先
    return {b, s: s + Math.random() * 0.9};
  }).filter(x => x.s > 1).sort((p, q) => q.s - p.s).map(x => x.b);
}
function moodResult(m, len) {
  let picks = moodPick(m, len);
  if (!picks.length) picks = [...A.ALL].sort(() => Math.random() - 0.5);
  const [b, ...rest] = picks, i = A.ALL.indexOf(b), pop = popText(b), tb = tFind(b.t);
  A.openModal(`<h3>あなたへの一冊</h3>${say(m.reply)}
    <div class="mres"><img src="${A.esc(coverSrc(b))}" alt="${A.esc(b.t)}の表紙${b.img ? '' : '（イメージ）'}"><div class="mt"><b>${A.esc(b.t)}</b><p class="lead">${A.esc(b.a)}・${A.esc(b.genre)}</p>
    ${pop ? `<div class="pop"><small>${popHead(b)}</small>${A.esc(pop)}</div>` : `<p>${A.esc(trim(b.d, 80))}</p>`}
    <div class="acts" style="margin-top:12px">${A.spots[b.genre] ? '<button class="sbtn dark" id="mgo">棚まで案内してもらう</button>' : ''}${tb ? '<button class="sbtn" id="mtry">試し読み</button>' : ''}<button class="sbtn" data-open="${i}">詳しく</button><a class="sbtn" href="${A.esc(buyUrl(b))}" target="_blank" rel="noopener sponsored">${buyLabel(b)}</a></div></div></div>
    ${rest.length ? `<p style="margin:18px 0 0;font-weight:700">ほかの候補</p><ul class="res">${rest.slice(0, 2).map(r => `<li><span class="sw" style="background:${A.esc(r.col)}"></span><span class="tt"><b>${A.esc(r.t)}</b><span>${A.esc(r.a)}・${A.esc(r.genre)}</span></span><span class="acts"><button class="sbtn" data-open="${A.ALL.indexOf(r)}">詳しく</button></span></li>`).join('')}</ul>` : ''}
    <div class="acts" style="margin-top:14px"><button class="sbtn" id="magain">もう一度診断する</button></div>${disc()}`);
  if (A.spots[b.genre]) A.$('mgo').addEventListener('click', () => guide(b.genre));
  if (tb) A.$('mtry').addEventListener('click', () => openRead(tb.key));
  A.$('magain').addEventListener('click', openMood);
}
// 棚の上に、ゆれる矢印を出して案内する
let arrow = null, arrowUntil = 0;
function guide(genre) {
  const s = A.spots[genre]; if (!s) return;
  A.goShelf(genre);
  const {THREE, scene} = A;
  if (!arrow) { arrow = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 20), new THREE.MeshBasicMaterial({color: 0xf2b24a})); arrow.rotation.x = Math.PI; }
  arrow.position.set(s.x + Math.sin(s.rot) * 0.45, s.y + 2.45, s.z + Math.cos(s.rot) * 0.45); arrow.userData.y0 = arrow.position.y; scene.add(arrow);
  const first = !arrowUntil || arrowUntil < performance.now(); arrowUntil = performance.now() + 20000;
  if (first) requestAnimationFrame(function bob(t) { if (t > arrowUntil) { scene.remove(arrow); return; } arrow.position.y = arrow.userData.y0 + Math.sin(t / 250) * 0.08; arrow.rotation.y = t / 600; requestAnimationFrame(bob); });
}

// ---- 店主の手書きPOP ----
// 平台ごとに店主が書いたPOP（data/hiraoki.js の pops）。data/pop.js より優先
function ownPops() { const o = {}; for (const t of Object.values(A.hiraoki || {})) if (t && t.pops && typeof t.pops === 'object') for (const [k, v] of Object.entries(t.pops)) if (v && String(v).trim()) o[k.trim()] = String(v).trim(); return o; }
let OWN = {}, PICKED = new Set();
function pickedPops() { const o = new Set(); for (const t of Object.values(A.hiraoki || {})) if (t && t.pops && typeof t.pops === 'object') Object.keys(t.pops).forEach(k => o.add(k.trim())); return o; }
function popText(b) { const r = rankOf(b.t); return OWN[b.t] || POP[b.t] || ((r >= 0 && r < 10) || PICKED.has(b.t) ? trim(b.d, 40) : ''); }
function popHead(b) { const r = rankOf(b.t); return RAKUTEN && r >= 0 ? `楽天ブックス売れ筋 ${r + 1}位` : '店主のひとこと'; }
function wrap(g, text, maxW) {
  const lines = []; let line = '';
  for (const ch of text) { if (g.measureText(line + ch).width > maxW && line) { if (/^[、。」』）！？…]$/.test(ch)) { line += ch; continue; } lines.push(line); line = ch; } else line += ch; }
  if (line) lines.push(line); return lines;
}
function popCanvas(b) {
  return A.canvas(320, 250, (g, w, h) => {
    g.fillStyle = '#fffaea'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e4d3a0'; g.lineWidth = 4; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = 'rgba(216,120,90,.75)'; g.fillRect(w / 2 - 50, 0, 100, 22);
    g.fillStyle = '#b0432f'; g.font = `700 22px "Zen Kaku Gothic New",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(popHead(b), w / 2, 46);
    g.fillStyle = '#3a2a1a'; g.font = `400 29px ${HAND}`;
    const lines = wrap(g, popText(b), w - 36).slice(0, 5), lh = 34, y0 = 150 - (lines.length - 1) * lh / 2 + 6;
    lines.forEach((s, i) => g.fillText(s, w / 2, y0 + i * lh));
    g.strokeStyle = '#d8503a'; g.lineWidth = 3; g.beginPath(); g.moveTo(40, h - 18); g.quadraticCurveTo(w / 2, h - 30, w - 40, h - 16); g.stroke();
  });
}
function pops() {
  const {THREE, put, box, tex, feats, prop} = A;
  const paper = new THREE.MeshLambertMaterial({color: 0xfff6dc}), clip = new THREE.MeshLambertMaterial({color: 0x4a4038});
  // 平台ごとに本をまとめて、POPのある本・ランキング上位の本から3冊まで
  const groups = [];
  for (const m of feats) { if (!m.userData.flat || m.userData.noPop) continue; let g = groups.find(g => g.table === m.userData.table && Math.abs(g.y - m.userData.y0) < 0.5 && Math.hypot(g.x - m.position.x, g.z - m.position.z) < 2.2); if (!g) groups.push(g = {x: m.position.x, z: m.position.z, y: m.userData.y0, table: m.userData.table, list: []}); g.list.push(m); }
  for (const g of groups) {
    g.x = g.list.reduce((s, m) => s + m.position.x, 0) / g.list.length; g.z = g.list.reduce((s, m) => s + m.position.z, 0) / g.list.length;
    const score = m => { const b = m.userData.bk, r = rankOf(b.t); return (POP[b.t] ? 20 : 0) + (r >= 0 ? 10 - r : -99); };
    const seen = new Set(), cfg = (A.hiraoki || {})[g.table] || {}, own = cfg.pops && typeof cfg.pops === 'object' ? Object.keys(cfg.pops).map(k => k.trim()) : [];
    // 店主がPOPを置く本を選んでいればその本に（書いた順に3枚まで）、'なし' ならPOPを置かない、どちらでもなければ今まで通り自動で選ぶ
    const chosen = cfg.pops === 'なし' ? [] : own.length ? own.map(t => g.list.find(m => m.userData.bk.t === t)).filter(m => m && popText(m.userData.bk))
      : g.list.filter(m => popText(m.userData.bk)).sort((a, b) => score(b) - score(a));
    chosen.filter(m => !seen.has(m.userData.bk.t) && seen.add(m.userData.bk.t)).slice(0, 3).forEach(m => {
      // 本の上には置かず、平台のふちにクリップで留めて、お客さん側へ垂らす
      const bk = m.userData.bk, dz = m.position.z - g.z, out = Math.sign(dz) || 1, edge = g.z + out * 2 * Math.abs(dz), top = m.userData.y0 - 0.025;
      const pivot = new THREE.Group(), hang = new THREE.Group(); pivot.add(hang);
      put(hang, box(0.27, 0.21, 0.006), [paper, paper, paper, paper, new THREE.MeshLambertMaterial({map: tex(popCanvas(bk))}), paper], 0, -0.06, 0);
      put(hang, box(0.05, 0.03, 0.02), clip, 0, 0.04, -0.004);
      hang.rotation.x = -0.22;
      pivot.rotation.set(0, out > 0 ? 0 : Math.PI, 0);
      pivot.position.set(m.position.x, top, edge + out * 0.012);
      A.scene.add(pivot); prop(pivot, () => A.openPanel(bk));
    });
  }
}
// 本のパネルに POP と「試し読み」ボタンを足す
function panelExtras(b) {
  const pd = A.$('pdesc'); let pop = A.$('ppop'), tryB = A.$('ptry');
  if (!pop) { pop = document.createElement('div'); pop.id = 'ppop'; pop.className = 'pop'; pd.parentNode.insertBefore(pop, pd); }
  if (!tryB) { tryB = document.createElement('button'); tryB.id = 'ptry'; tryB.className = 'sbtn'; A.$('pwl').after(tryB); tryB.addEventListener('click', () => { const t = tFind(tryB.dataset.key); if (t) openRead(t.key); }); }
  const text = popText(b); pop.hidden = !text; pop.innerHTML = text ? `<small>${A.esc(popHead(b))}</small>${A.esc(text)}` : '';
  const tb = tFind(b.t); tryB.style.display = tb ? '' : 'none'; tryB.dataset.key = tb ? tb.key : ''; tryB.textContent = '試し読みする（青空文庫）';
}

K.talkButtons.push(['今の気分で選んでもらう', openMood]);
K.panelHooks.push(panelExtras);
K.ready(api => {
  A = api; OWN = ownPops(); PICKED = pickedPops();
  corner();
  // 手書き風の文字が読み込めてからPOPを描く（読み込めなければふつうの文字で）
  const all = Object.values(POP).join('') + Object.values(OWN).join('') + A.RANKING.map(b => b.d).join('') + '店主のひとこと楽天ブックス売れ筋位0123456789';
  fontReady.then(() => document.fonts ? Promise.race([document.fonts.load('400 29px Yomogi', all), new Promise(r => setTimeout(r, 2500))]) : 0).catch(() => {}).then(pops);
});
})();
