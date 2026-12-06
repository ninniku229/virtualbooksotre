{
const CFG = window.SHOP_CONFIG || {};
const ASSOC_TAG = (CFG.associateTag || '').trim();
const DISC = CFG.disclosure || 'Amazonのアソシエイトとして、当サイトは適格販売により収入を得ています。';
const GENRES = {};
const SRC = window.SHOP_SOURCE || {}, RAKUTEN = SRC.name === 'rakuten', PICKS = SRC.name === 'picks';
for (const [g, list] of Object.entries(window.SHOP_BOOKS || {})) GENRES[g] = list.map(b => [b.title || '', b.author || '', b.desc || '', (b.asin || '').trim(), {url: b.url || '', img: b.image || '', col: b.color || '', isbn: b.isbn || ''}]);
const GN = Object.keys(GENRES);
const PAL = ['#f2ece0','#1f2f4a','#c9b48a','#7a2e2a','#e8e2d4','#3d5a3a','#d8cdb8','#2f4a6b','#b8603a','#f4f0e6','#5a4a3a','#8aa0a8','#e9dcc0','#2a2a2a'];
const kindleSearch = q => 'https://www.amazon.co.jp/s?k=' + encodeURIComponent(q) + '&i=digital-text' + (ASSOC_TAG ? '&tag=' + encodeURIComponent(ASSOC_TAG) : '');
const rakutenAff = url => SRC.affiliateId ? 'https://hb.afl.rakuten.co.jp/hgc/' + encodeURIComponent(SRC.affiliateId) + '/?pc=' + encodeURIComponent(url) + '&m=' + encodeURIComponent(url) : url;
const rakutenSearch = q => rakutenAff('https://books.rakuten.co.jp/search?sitem=' + encodeURIComponent(q));
// CDは、Amazonの「ミュージック」の検索結果へ
const musicSearch = q => 'https://www.amazon.co.jp/s?k=' + encodeURIComponent(q) + '&i=popular' + (ASSOC_TAG ? '&tag=' + encodeURIComponent(ASSOC_TAG) : '');
const amazonUrl = b => b.asin ? 'https://www.amazon.co.jp/dp/' + encodeURIComponent(b.asin) + (ASSOC_TAG ? '?tag=' + encodeURIComponent(ASSOC_TAG) : '') : b.kind === 'cd' ? musicSearch(b.t + ' ' + b.a) : kindleSearch(b.t + ' ' + b.a);
// 売っている場所: 楽天のデータから来た本は楽天ブックスへ（楽天の規約）、それ以外はAmazonへ
const buyUrl = b => b.url || amazonUrl(b);
const buyLabel = b => b.url ? '楽天ブックスで見る' : b.kind === 'cd' ? 'AmazonでCDを見る' : b.isbn ? 'Amazonで見る' : 'AmazonでKindle版を見る';
const mkBook = (b, g, col) => ({t: b[0], a: b[1], d: b[2], asin: b[3], url: b[4].url, img: b[4].img, col: b[4].col || col, isbn: b[4].isbn, genre: g});
// ---- 店の大きさ ----
// ワンフロアの小さな本屋（純喫茶風）。x -7〜7（東が+）、z -9〜9（南が+。入口は南の真ん中）
const CEIL = 3.3, X = 7, Z = 9;
// FH / F3 / H3 は、むかし2F・3Fがあったころの名前。ほかのファイルが読んでも困らないよう残している（今はワンフロア）
const FH = 4.5, F3 = FH * 2, H3 = 4.2;
const lvOf = () => 0;

const cv = document.getElementById('c');
const COARSE = matchMedia('(pointer:coarse)').matches;
const renderer = new THREE.WebGLRenderer({canvas: cv, antialias: !COARSE, powerPreference: 'high-performance'}); // スマホは画素が細かいので、ふちのなめらか処理は省いて軽くする
renderer.setPixelRatio(Math.min(devicePixelRatio, COARSE ? 1.5 : 1.75)); // スマホは少し粗くして軽くする
const ANI = renderer.capabilities.getMaxAnisotropy();
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x24180f);
scene.fog = new THREE.Fog(0x24180f, 16, 36);
const cam = new THREE.PerspectiveCamera(66, 1, 0.05, 60);
cam.rotation.order = 'YXZ';
let yaw = 0, pitch = 0.04, gy = 0;
const START = [0, 8.1];
cam.position.set(START[0], 1.6, START[1]);

// 色: ダークウッド（くるみ・こげ茶）、赤いベルベット、真鍮、大理石
const M = c => new THREE.MeshLambertMaterial({color: c});
const oak = M(0x7a4a2c), oakD = M(0x4a2a17), white = M(0xf1e9dc), fabric = M(0x7c2230), fabric2 = M(0x5e2a1c), leaf = M(0x5e8a4a), leaf2 = M(0x739e58), pot = M(0x9a7440), dark = M(0x2a1a10);
const brass = M(0xc49a4a), wallM = M(0xe2d2b2);
const glass = new THREE.MeshLambertMaterial({color: 0xf0d8a8, transparent: true, opacity: 0.3, depthWrite: false});
const pageM = M(0xeee4cc);
const geoC = {};
const box = (w, h, d) => geoC[w + ',' + h + ',' + d] || (geoC[w + ',' + h + ',' + d] = new THREE.BoxGeometry(w, h, d));
function put(parent, geo, mat, x, y, z) { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); parent.add(o); return o; }
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function tex(c, rx = 1, ry = 1) { const t = new THREE.CanvasTexture(c); t.anisotropy = ANI; if (rx !== 1 || ry !== 1) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); } return t; }
function vText(g, s, x, y, size, maxH) { const step = Math.min(size * 1.08, maxH / s.length); g.font = `700 ${Math.min(size, step)}px "Shippori Mincho",serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; [...s].forEach((ch, i) => { g.save(); g.translate(x, y + step * (i + .5)); if ('ー・…「」'.includes(ch)) g.rotate(Math.PI / 2); g.fillText(ch, 0, 0); g.restore(); }); }
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ---- 建物 ----
const blocks = [], occluders = [];
const block = (x0, x1, z0, z1, lv = 0) => blocks.push([x0, x1, z0, z1, lv]);
// 床: こげ茶の板張り
const planks = canvas(512, 512, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(${22 + (i * 3) % 7},${38 + (i * 7) % 10}%,${21 + (i * 13) % 6}%)`; g.fillRect(0, i * 64, w, 64); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, i * 64, w, 2); g.fillRect(((i * 197) % 400) + 50, i * 64, 2, 64); g.fillStyle = 'rgba(255,220,170,.05)'; g.fillRect(0, i * 64 + 6, w, 10); } });
function floorPlane(x0, x1, z0, z1, y, tint) { const w = x1 - x0, d = z1 - z0; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({map: tex(planks, w / 3, d / 3), color: tint || 0xffffff})); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); scene.add(m); return m; }
// 歩ける床 [x0, x1, z0, z1, 高さ]
const FLOORS = [[-X, X, -Z, Z, 0]];
const inRect = (x, z, r) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3];
function groundAt(x, z) { return FLOORS.some(f => inRect(x, z, f)) ? 0 : null; }

const segBlock = (axis, c, a, b) => { if (b - a < 0.01) return; if (axis === 'x') block(c - 0.06, c + 0.06, a, b); else block(a, b, c - 0.06, c + 0.06); };
// 壁。axis 'x' は x=c に沿って z が a〜b、'z' は z=c に沿って x が a〜b。ops は開口部 [a, b, 下, 上]
function wallLine(axis, c, a, b, y0, y1, ops = [], mat = wallM, opt = {}) {
  const t = opt.t || 0.06, sorted = [...ops].sort((p, q) => p[0] - q[0]);
  const piece = (pa, pb, ya, yb) => { if (pb - pa < 0.01 || yb - ya < 0.01) return; const m = (pa + pb) / 2, L = pb - pa, h = yb - ya;
    const o = axis === 'x' ? put(scene, box(t, h, L), mat, c, (ya + yb) / 2, m) : put(scene, box(L, h, t), mat, m, (ya + yb) / 2, c); if (!opt.noOcc) occluders.push(o); };
  let p = a;
  for (const [oa, ob, lo, hi] of sorted) { piece(p, oa, y0, y1); piece(oa, ob, y0, Math.max(y0, lo)); piece(oa, ob, Math.min(y1, hi), y1); p = ob; }
  piece(p, b, y0, y1);
  if (!opt.noBlock) segBlock(axis, c, a, b);
}
// 窓の外の景色。見ている人の時刻に合わせて、朝・昼・夕方・夜の空に変わる。上の段は色ガラス（純喫茶の窓）
const SKIES = {
  night: {sky: ['#0d1630', '#1b2847', '#2b3452'], tree: 'rgba(18,28,30,.85)', stars: true, hemi: 0.78, sun: 0.0},
  dawn: {sky: ['#62729e', '#e7aa8c', '#f7dab6'], tree: 'rgba(70,92,72,.65)', hemi: 0.84, sun: 0.18},
  day: {sky: ['#bcdcec', '#e6f0ee', '#f4efe2'], tree: 'rgba(110,150,90,.55)', hemi: 0.9, sun: 0.32},
  evening: {sky: ['#95b9d6', '#f2d3a6', '#f6c68e'], tree: 'rgba(96,120,78,.6)', hemi: 0.88, sun: 0.28},
  dusk: {sky: ['#36457a', '#d97c5c', '#f2a86c'], tree: 'rgba(48,50,46,.75)', hemi: 0.82, sun: 0.1},
};
function skyNow(d = new Date()) { const h = d.getHours() + d.getMinutes() / 60; return h < 4.5 || h >= 19.5 ? 'night' : h < 6.5 ? 'dawn' : h < 16 ? 'day' : h < 17.5 ? 'evening' : 'dusk'; }
function drawWindow(g, w, h, k) {
  const S = SKIES[k], gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, S.sky[0]); gr.addColorStop(.7, S.sky[1]); gr.addColorStop(1, S.sky[2]); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  if (S.stars) { let sd = 9; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; g.fillStyle = 'rgba(255,246,220,.85)'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(r() * w, r() * h * 0.6, 0.8 + r() * 1.4, 0, 7); g.fill(); } }
  g.fillStyle = S.tree; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(i * 64 + 20, h - 40 + (i % 3) * 10, 60 + (i % 4) * 14, 0, 7); g.fill(); }
  // 上の段の色ガラス
  const top = h * 0.3, cols = ['rgba(196,120,40,.85)', 'rgba(120,30,40,.8)', 'rgba(70,110,60,.8)', 'rgba(220,180,90,.85)'];
  for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { g.fillStyle = cols[(i + j * 3) % 4]; g.fillRect(i * w / 8, j * top / 2, w / 8, top / 2); }
  g.fillStyle = '#2e1b0f'; const bar = (x, y, bw, bh) => g.fillRect(x, y, bw, bh);
  bar(0, 0, w, 14); bar(0, h - 14, w, 14); bar(0, 0, 14, h); bar(w - 14, 0, 14, h); bar(0, top - 5, w, 10);
  for (let i = 1; i < 8; i++) bar(i * w / 8 - 2, 0, 4, top); bar(0, top / 2 - 2, w, 4);
  for (let i = 1; i < 4; i++) bar(i * w / 4 - 4, top, 8, h - top); bar(0, top + (h - top) / 2 - 3, w, 6);
}
let skyKey = skyNow();
const winC = canvas(512, 576, (g, w, h) => drawWindow(g, w, h, skyKey)), winTex = [], LIGHT = {};
function applySky() { // 時間帯が変わったら窓と光を描きかえる（数分ごとに確認）
  const k = skyNow(); if (k === skyKey && LIGHT.done) return; skyKey = k; LIGHT.done = true;
  drawWindow(winC.getContext('2d'), winC.width, winC.height, k); winTex.forEach(t => { t.needsUpdate = true; });
  if (LIGHT.hemi) { LIGHT.hemi.intensity = SKIES[k].hemi; LIGHT.sun.intensity = SKIES[k].sun; }
}
// 窓（ry はこちら向きの回転）。歩いて抜けられないよう当たり判定も置く
function winWall(axis, c, a, b, y0, y1, ry, rx = 1, rY = 1) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(b - a, y1 - y0), new THREE.MeshBasicMaterial({map: (winTex[winTex.length] = tex(winC, rx, rY))}));
  if (axis === 'x') m.position.set(c, (y0 + y1) / 2, (a + b) / 2); else m.position.set((a + b) / 2, (y0 + y1) / 2, c);
  m.rotation.y = ry; scene.add(m); occluders.push(m); segBlock(axis, c, a, b);
}
function ceilPlane(x0, x1, z0, z1, y, mat) { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat || M(0xd9c8a6)); m.rotation.x = Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); scene.add(m); return m; }
// 琥珀色のガラスのペンダントライト
const shadeM = new THREE.MeshBasicMaterial({color: 0xf0a850}), bulbM = new THREE.MeshBasicMaterial({color: 0xfff0c8});
const shadeG = new THREE.SphereGeometry(0.24, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), globeG = new THREE.SphereGeometry(0.09, 12, 8);
function pendant(x, y, z, top = CEIL, s = 1) {
  const sh = put(scene, shadeG, shadeM, x, y, z); sh.scale.set(s, s * 0.8, s); sh.material.side = THREE.DoubleSide;
  put(scene, globeG, bulbM, x, y - 0.04 * s, z).scale.setScalar(s);
  put(scene, new THREE.CylinderGeometry(0.008, 0.008, top - y), dark, x, (top + y) / 2, z);
}
// 壁の小さなブラケットライト
function sconce(x, y, z, ry) { const g = new THREE.Group(); put(g, box(0.06, 0.16, 0.04), brass, 0, 0, 0.02); put(g, new THREE.CylinderGeometry(0.06, 0.09, 0.14, 12), shadeM, 0, 0.1, 0.12); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); }

function building() {
  floorPlane(-X, X, -Z, Z, 0);
  // 南: 入口のガラス戸と、その両側の格子窓（上は色ガラス）
  const DOOR = [-1.0, 1.0], WL = [-6.4, -1.6], WR = [1.6, 6.4], wlo = 0.85, whi = 2.55;
  wallLine('z', Z, -X, X, 0, CEIL, [[...WL, wlo, whi], [...DOOR, 0, 2.4], [...WR, wlo, whi]], wallM, {noBlock: true});
  winWall('z', Z + 0.03, ...WL, wlo, whi, Math.PI); winWall('z', Z + 0.03, ...WR, wlo, whi, Math.PI);
  winWall('z', Z + 0.03, ...DOOR, 0, 2.4, Math.PI); winTex[winTex.length - 1].repeat.x = 0.5;
  segBlock('z', Z, -X, X);
  // 入口の戸の枠と取っ手、窓枠
  [DOOR, WL, WR].forEach(([a, b], i) => { const lo = i ? wlo : 0, hi = i ? whi : 2.4; put(scene, box(b - a + 0.16, 0.1, 0.12), oakD, (a + b) / 2, hi + 0.05, Z - 0.04); put(scene, box(0.08, hi - lo, 0.12), oakD, a - 0.04, (lo + hi) / 2, Z - 0.04); put(scene, box(0.08, hi - lo, 0.12), oakD, b + 0.04, (lo + hi) / 2, Z - 0.04); if (i) put(scene, box(b - a + 0.2, 0.06, 0.26), oakD, (a + b) / 2, lo - 0.03, Z - 0.1); });
  put(scene, box(0.04, 0.4, 0.04), brass, 0.75, 1.05, Z - 0.08);
  // 西・北・東: しっくいの壁（ほとんど書架で隠れる）
  wallLine('x', -X, -Z, Z, 0, CEIL); wallLine('x', X, -Z, Z, 0, CEIL); wallLine('z', -Z, -X, X, 0, CEIL);
  // 腰板（ダークウッド）と、天井の回り縁
  const pnl = {t: 0.03, noBlock: true, noOcc: true};
  wallLine('x', -X + 0.04, -Z, Z, 0, 1.0, [], oakD, pnl); wallLine('x', X - 0.04, -Z, Z, 0, 1.0, [], oakD, pnl);
  wallLine('z', -Z + 0.04, -X, X, 0, 1.0, [], oakD, pnl); wallLine('z', Z - 0.04, -X, X, 0, wlo, [[...DOOR, 0, 2.4]], oakD, pnl);
  [['x', -X + 0.06], ['x', X - 0.06], ['z', -Z + 0.06], ['z', Z - 0.06]].forEach(([a, c]) => wallLine(a, c, a === 'x' ? -Z : -X, a === 'x' ? Z : X, CEIL - 0.12, CEIL, [], oakD, {t: 0.1, noBlock: true, noOcc: true}));
  // 天井: 生成りの天井に、こげ茶の梁
  ceilPlane(-X, X, -Z, Z, CEIL, new THREE.MeshLambertMaterial({color: 0xd8c7a4, emissive: 0x3a2a18})); // 下からの光が少ないので、少し自分で明るく
  for (let z = -Z + 1.5; z < Z; z += 2.0) put(scene, box(2 * X, 0.16, 0.14), oakD, 0, CEIL - 0.08, z);
  put(scene, box(0.16, 0.12, 2 * Z), oakD, -2.4, CEIL - 0.2, 0); put(scene, box(0.16, 0.12, 2 * Z), oakD, 2.4, CEIL - 0.2, 0);
  // 照明: やわらかい琥珀色
  LIGHT.hemi = new THREE.HemisphereLight(0xffe4c0, 0x4a2c18, 0.9); scene.add(LIGHT.hemi);
  const sun = LIGHT.sun = new THREE.DirectionalLight(0xffd8a8, 0.3); sun.position.set(2, 6, 10); scene.add(sun);
  applySky(); setInterval(applySky, 3 * 60 * 1000);
  [[0, 2.7, -4.5], [0, 2.7, 4.0]].forEach(p => { const L = new THREE.PointLight(0xffc888, 0.55, 13, 1.5); L.position.set(...p); scene.add(L); });
  // 壁のブラケットライト（書架の上）
  for (const z of [-6.6, -2.9, 0.8]) { sconce(-X + 0.06, 2.95, z, Math.PI / 2); sconce(X - 0.06, 2.95, z, -Math.PI / 2); }
  for (const x of [-4.6, 0, 4.6]) sconce(x, 2.95, -Z + 0.06, 0);
}

// ---- 本棚 ----
const CW = 1536, CH = 360, PW = 1.7, PH = 0.4, PXM = CW / PW;
const rowCache = {};
// ---- 棚の本: 1冊ずつ重複なく並べる ----
// 棚の段ごとに「その段に並ぶ本」を決めて（allocateShelves）、近くの段だけ背表紙・面陳の絵を描く（updateShelfRows）。
// 遠くの段はジャンルごとの簡単な絵を共有するので、3000冊でもスマホで重くならない。
const BROWS = [], UNITS = [], TABLE_T = new Set();
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return (h >>> 0) / 4294967296; };
const farCache = {};
function farTex(gi) {
  if (farCache[gi]) return farCache[gi];
  seed = 500 + gi * 31;
  const c = canvas(256, 60, g => { let x = 2; while (x < 252) { const w = 4 + rnd() * 6, h = 30 + rnd() * 26; g.fillStyle = PAL[Math.floor(rnd() * PAL.length)]; g.fillRect(x, 60 - h, w, h); x += w + 0.6; if (rnd() < 0.12) x += 10 + rnd() * 14; } });
  return farCache[gi] = tex(c);
}
const FACE_W = 0.15, GAP = 0.012, ROW_A = PW - 0.08;
// 1段に並べる本の並び方を決める（棚の幅に合わせて、表紙を見せる「面陳」の数を変える）
function layoutRow(books) {
  const items = books.map(b => ({b, w: 0.03 + hash(b.t + b.a) * 0.026, h: 0.25 + hash(b.a + b.t) * 0.11, face: false}));
  let used = items.reduce((a, it) => a + it.w + GAP, 0);
  const order = items.map((it, i) => i).sort((p, q) => (items[q].b.img ? 1 : 0) - (items[p].b.img ? 1 : 0) || p - q);
  for (const i of order) { const it = items[i], d = FACE_W - it.w; if (used + d > ROW_A) continue; it.face = true; used += d; }
  const n = items.length, extra = Math.max(0, ROW_A - used), gap = GAP + Math.min(0.05, extra / Math.max(1, n - 1));
  const span = items.reduce((a, it) => a + (it.face ? FACE_W : it.w), 0) + gap * (n - 1);
  let x = Math.max(0.03, (PW - span) / 2) * PXM;
  return items.map(it => { const w = (it.face ? FACE_W : it.w) * PXM, h = (it.face ? FACE_W * 1.42 : it.h) * PXM, seg = {x0: x, x1: x + w, h, bk: it.b, face: it.face}; x += w + gap * PXM; return seg; });
}
function spineDraw(g, s) {
  const b = s.bk, col = b.col, light = isLight(col), th = s.x1 - s.x0, h = s.h, x = s.x0, top = CH - h;
  if (s.face) { coverInto(g, b, x, top, th, h); return; }
  g.fillStyle = col; g.fillRect(x, top, th, h);
  const gr = g.createLinearGradient(x, 0, x + th, 0); gr.addColorStop(0, 'rgba(0,0,0,.18)'); gr.addColorStop(.45, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(0,0,0,.22)'); g.fillStyle = gr; g.fillRect(x, top, th, h);
  const fg = light ? '#2b2118' : '#f6eedc', acc = light ? '#9a3a2a' : '#d8b46a';
  g.fillStyle = acc; g.fillRect(x, top + 12, th, 2); g.fillRect(x, CH - 16, th, 2);
  g.fillStyle = fg; vText(g, b.t, x + th / 2, top + 22, Math.min(th * 0.66, 30), h - 120);
  g.fillStyle = acc; vText(g, b.a, x + th / 2, CH - 90, Math.min(th * 0.42, 15), 70);
}
function coverInto(g, b, x, y, w, h) {
  const light = isLight(b.col);
  g.fillStyle = b.col; g.fillRect(x, y, w, h); g.strokeStyle = light ? '#9a3a2a' : '#d8b46a'; g.lineWidth = 2; g.strokeRect(x + 6, y + 6, w - 12, h - 12);
  g.fillStyle = light ? '#2b2118' : '#f6eedc'; vText(g, b.t, x + w * 0.62, y + 16, Math.min(26, w * 0.2), h - 40);
  g.fillStyle = light ? '#9a3a2a' : '#d8b46a'; vText(g, b.a, x + w * 0.28, y + h * 0.45, Math.min(14, w * 0.11), h * 0.5);
}
const imgCache = new Map();
function coverImage(b, cb) {
  if (!b.img || location.protocol === 'file:') return;
  let e = imgCache.get(b.img);
  if (!e) { e = {img: null, ok: false, cbs: []}; imgCache.set(b.img, e); coverLoad(b.img, im => { e.img = im; e.ok = true; e.cbs.forEach(f => f(im)); e.cbs = []; }); if (imgCache.size > 400) imgCache.delete(imgCache.keys().next().value); }
  if (e.ok) cb(e.img); else e.cbs.push(cb);
}
function buildRowTex(rec, hi) {
  const sc = hi ? (COARSE ? 1 : 1.5) : COARSE ? 0.5 : 0.75, c = document.createElement('canvas'); c.width = CW * sc; c.height = CH * sc;
  const g = c.getContext('2d'); g.scale(sc, sc);
  for (const sg of rec.segs) spineDraw(g, sg);
  const t = tex(c); rec.tex = t; rec.hi = !!hi; rec.mat.map = t; rec.mat.needsUpdate = true;
  for (const sg of rec.segs) if (sg.face && sg.bk.img) coverImage(sg.bk, img => { if (rec.tex !== t) return; g.drawImage(img, sg.x0, CH - sg.h, sg.x1 - sg.x0, sg.h); t.needsUpdate = true; });
}
function dropRowTex(rec) { if (!rec.tex) return; rec.mat.map = farTex(rec.gi); rec.mat.needsUpdate = true; rec.tex.dispose(); rec.tex = null; rec.hi = false; }
let rowTick = 0, hiRows = [];
const HI_MAX = 6;
function updateShelfRows(now) {
  if (now - rowTick < 250 || !BROWS.length) return; rowTick = now;
  const p = cam.position, MAX = COARSE ? 30 : 80, DIST = (COARSE ? 9 : 13) * Math.min(2.5, zoom);
  // 裏側や真横からしか見えない段は描かない。ズーム中は、見ている方向の段を近い段と同じように扱う（遠くの棚も本の絵になる）
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), cone = Math.cos(Math.min(1.2, cam.fov * cam.aspect * Math.PI / 360 + 0.15));
  for (const r of BROWS) if (r.draw && r.nrm) r.draw.visible = (r.pos.x - p.x) * r.nrm.x + (r.pos.z - p.z) * r.nrm.z < 0.3; // 裏側からしか見えない段は描かない
  const near = [];
  for (const r of BROWS) { if (!r.segs.length || Math.abs(r.pos.y - p.y) > 3) continue; const dx = r.pos.x - p.x, dz = r.pos.z - p.z; let d = Math.hypot(dx, dz); if (d > 1.2 && dx * r.nrm.x + dz * r.nrm.z > -0.15 * d) continue; if (zoom > 1.2) d = (dx * fx + dz * fz) / (d || 1) > cone ? d / zoom : d * 1.5; if (d < DIST) near.push([d, r]); }
  near.sort((a, b) => a[0] - b[0]); const want = new Set(near.slice(0, MAX).map(x => x[1]));
  // ズーム中は、見ている段（PCはマウスの先、スマホは真ん中）だけ細かい絵に描き直して、表紙や背の文字をくっきりさせる
  if (zoom > 1.3) {
    ndc.set((COARSE ? 0.5 : focusX / innerWidth) * 2 - 1, 1 - (COARSE ? 0.5 : focusY / innerHeight) * 2); ray.setFromCamera(ndc, cam); ray.far = 20;
    const h = ray.intersectObjects([...rows, ...occluders])[0], fr = h && h.object.userData.segs && BROWS.find(r => r.mat === h.object.material);
    if (fr && fr.segs.length) { want.add(fr); if (!fr.hi) { dropRowTex(fr); buildRowTex(fr, true); hiRows = hiRows.filter(r => r !== fr); hiRows.push(fr); } }
  }
  while (hiRows.length > HI_MAX) { const r = hiRows.shift(); if (r.hi) dropRowTex(r); }
  for (const r of hiRows) want.add(r);
  for (const r of BROWS) if (r.tex && !want.has(r)) { dropRowTex(r); hiRows = hiRows.filter(x => x !== r); }
  let built = 0; for (const r of want) { if (r.tex) continue; buildRowTex(r); if (++built >= (COARSE ? 2 : 4) * (zoom > 1.2 ? 2 : 1)) break; }
}
// 店の棚（段）にジャンルと本を割り当てる。平台に置いた本は棚に置かない（同じ本が2か所に出ないように）
let allocated = false;
function allocateShelves() {
  scene.updateMatrixWorld(true);
  const pools = GN.map(g => ALL.filter(b => b.genre === g && !TABLE_T.has(b.t)));
  const R = BROWS.length, B = pools.reduce((a, l) => a + l.length, 0);
  if (!R || !B) return;
  // ジャンルの冊数に合わせて、棚（ひとまとまり）ごとにジャンルを決める
  const quota = pools.map(l => R * l.length / B), got = GN.map(() => 0);
  // 2回目（あとから作った棚を足すとき）は、決めたジャンルを変えずに足りないジャンルへ回す（看板はまとめて描画済みのため）
  let gi = 0;
  for (const u of UNITS) {
    if (u.done) { got[u.gi] += u.rows.length; continue; }
    if (allocated) { let k = 0; quota.forEach((q, j) => { if (q - got[j] > quota[k] - got[k]) k = j; }); u.gi = k; }
    else { while (gi < GN.length - 1 && got[gi] >= quota[gi] - u.rows.length / 2) gi++; u.gi = gi; }
    got[u.gi] += u.rows.length; u.done = true;
  }
  allocated = true;
  const unique = B >= R * 5; // 本が少ないとき（試作の青空文庫など）は、平台の本も含めて同じ本をくり返して棚を埋める
  if (!unique) GN.forEach((g, k) => { pools[k] = ALL.filter(b => b.genre === g); });
  GN.forEach((g, k) => {
    const rs = UNITS.filter(u => u.gi === k).flatMap(u => u.rows), pool = unique ? pools[k].slice(0, rs.length * 9) : pools[k]; if (!rs.length || !pool.length) return; // 1段9冊まで（データが多すぎても段からはみ出さない）
    rs.forEach((r, n) => {
      let books;
      if (unique) books = pool.slice(Math.floor(n * pool.length / rs.length), Math.floor((n + 1) * pool.length / rs.length));
      else { books = []; for (let m = 0; m < 30; m++) books.push(pool[(n * 7 + m * 3) % pool.length]); }
      r.gi = k; r.segs.length = 0; layoutRow(books).forEach(sg => r.segs.push(sg));
      if (!unique) { const keep = []; let w = 0; for (const sg of r.segs) { if (sg.x1 > CW - 40) break; keep.push(sg); } r.segs.length = 0; keep.forEach(sg => r.segs.push(sg)); }
      r.mat.map = farTex(k); if (!r.pos) { r.pos = r.mesh.getWorldPosition(new THREE.Vector3()); r.nrm = r.mesh.getWorldDirection(new THREE.Vector3()); } // nrm: 段の表が向いている方向
    });
  });
  for (const u of UNITS) { if (u.sign.material !== signMat(GN[u.gi])) u.sign.material = signMat(GN[u.gi]); if (u.tall === true && !spots[GN[u.gi]]) spots[GN[u.gi]] = {x: u.x, y: u.y, z: u.z, rot: u.rot}; }
  for (const u of UNITS) if (!spots[GN[u.gi]]) spots[GN[u.gi]] = {x: u.x, y: u.y, z: u.z, rot: u.rot}; // 島の棚だけのジャンルも「棚へ行く」で案内できるように
}
const signCache = {};
function signMat(text) { return signCache[text] || (signCache[text] = new THREE.MeshBasicMaterial({map: tex(canvas(512, 80, (g, w, h) => { g.fillStyle = '#2a190e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b8924a'; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#ecc97e'; g.font = '700 46px "Shippori Mincho",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2); }))})); }
const spots = {}, rows = [], rowGeo = new THREE.PlaneGeometry(PW, PH), signGeo = new THREE.PlaneGeometry(1.1, 0.17);
function shelf(x, y, z, rot, gi, sd, tall) {
  // 現実の書店の棚のように、どの段も手が届く高さにして本を並べる。いちばん下はストッカー（引き出し）
  // tall: true=背の高い壁・通路の棚（4段） / 'mid'=中くらいの棚（3段） / false=腰の高さの平台まわりの棚（2段）
  gi = ((gi % GN.length) + GN.length) % GN.length;
  const MID = tall === 'mid', n = tall === true ? 5 : MID ? 3 : 2, W = 1.8, D = 0.4, base = 0.36, rh = 0.42, top = base + n * rh, H = tall ? top + 0.24 : top + 0.03, g = new THREE.Group();
  put(g, box(W, H, 0.03), oakD, 0, H / 2, -D / 2 + 0.015);
  [-1, 1].forEach(s => put(g, box(0.05, H, D), oak, s * (W / 2 - 0.025), H / 2, 0));
  for (let i = 0; i <= n; i++) put(g, box(W, 0.035, D), oak, 0, base + i * rh, 0);
  // ストッカー: 引き出し2つと取っ手
  put(g, box(W - 0.1, base - 0.04, D - 0.02), oakD, 0, (base - 0.04) / 2 + 0.02, 0.01);
  [-0.43, 0.43].forEach(dx => { put(g, box(0.8, base - 0.1, 0.012), oak, dx, base / 2, D / 2 + 0.006); put(g, box(0.16, 0.022, 0.02), dark, dx, base / 2 + 0.04, D / 2 + 0.018); });
  const unit = {gi, x, y, z, rot, tall, rows: [], sign: null};
  if (tall) { put(g, box(W, H - top, D), oak, 0, (H + top) / 2, 0); unit.sign = put(g, signGeo, signMat(GN[gi]), 0, (H + top) / 2, D / 2 + 0.003); }
  else { const s = unit.sign = put(g, signGeo, signMat(GN[gi]), 0, H + 0.1, D / 2 - 0.06); s.scale.set(0.8, 0.8, 1); }
  UNITS.push(unit);
  for (let i = 0; i < n; i++) {
    const y0 = base + i * rh + 0.0175, mat = new THREE.MeshBasicMaterial({map: farTex(gi), alphaTest: 0.5, color: 0xf3eadc}); // 本は照明に左右されない色で（暗い店でも表紙がはっきり見える）
    const r = put(g, rowGeo, mat, 0, y0 + PH / 2, D / 2 - 0.03); r.userData.segs = []; rows.push(r);
    const rec = {mat, mesh: r, segs: r.userData.segs, gi, tex: null, pos: null}; BROWS.push(rec); unit.rows.push(rec);
  }
  g.position.set(x, y, z); g.rotation.y = rot; scene.add(g);
  const side = Math.abs(Math.sin(rot)) > 0.5, hx = side ? D / 2 : W / 2, hz = side ? W / 2 : D / 2;
  block(x - hx, x + hx, z - hz, z + hz, lvOf(y));
  return g;
}
function shelfRun(axis, c, a, b, y, rot, gi, tall, skip = [], sd = 0) {
  const n = Math.floor((b - a + 0.05) / 1.85), pad = (b - a - n * 1.85) / 2;
  for (let i = 0; i < n; i++) {
    const t = a + pad + 1.85 * (i + 0.5);
    if (skip.some(([p, q]) => t + 0.92 > p && t - 0.92 < q)) continue;
    if (axis === 'x') shelf(c, y, t, rot, gi + Math.floor(i / 2), sd + i, tall); else shelf(t, y, c, rot, gi + Math.floor(i / 2), sd + i, tall);
  }
}

// ---- 家具 ----
function sofa(x, y, z, rot, mat, w = 2.0) { const g = new THREE.Group(); put(g, box(w, 0.42, 0.9), mat, 0, 0.21, 0); put(g, box(w, 0.5, 0.2), mat, 0, 0.62, -0.35); [-1, 1].forEach(s => put(g, box(0.18, 0.62, 0.9), mat, s * (w / 2 - 0.09), 0.31, 0)); g.position.set(x, y, z); g.rotation.y = rot; scene.add(g); const side = Math.abs(Math.sin(rot)) > 0.5, hx = side ? 0.45 : w / 2, hz = side ? w / 2 : 0.45; block(x - hx, x + hx, z - hz, z + hz, lvOf(y)); }
function table(x, y, z, w, d, h = 0.45) { put(scene, box(w, 0.05, d), oak, x, y + h, z); put(scene, box(w * 0.7, h, d * 0.6), oakD, x, y + h / 2, z); block(x - w / 2, x + w / 2, z - d / 2, z + d / 2, lvOf(y)); }
function plant(x, y, z, s = 1) { put(scene, new THREE.CylinderGeometry(0.25 * s, 0.2 * s, 0.5 * s, 16), pot, x, y + 0.25 * s, z); [[0, 1.0, 0, .45], [.2, 1.35, .1, .35], [-.18, 1.3, -.12, .32]].forEach(([dx, dy, dz, r], i) => put(scene, new THREE.SphereGeometry(r * s, 12, 10), i ? leaf2 : leaf, x + dx * s, y + dy * s, z + dz * s)); block(x - .3 * s, x + .3 * s, z - .3 * s, z + .3 * s, lvOf(y)); }
const feats = [];
function isLight(col) { const n = parseInt(col.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150; }
// 本物の表紙を3Dの平積みに貼る。自サイトの /api/cover 経由で読む（Vercel上でだけ動く。読めなければ生成した表紙のまま）
// 画像サーバーがブラウザからの直接読み込みを許していれば直接読み（Vercelの転送量を使わない）、だめなら中継に切り替える
const noDirect = new Set();
function coverLoad(src, ok) {
  const host = (src.match(/^https:\/\/([^/]+)/) || [])[1] || '', proxy = '/api/cover?u=' + encodeURIComponent(src);
  const go = (url, retry) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = () => { if (retry) { noDirect.add(host); go(proxy, false); } }; im.src = url; };
  if (host && !noDirect.has(host) && /(^|\.)openbd\.jp$/.test(host)) go(src, true); else go(proxy, false);
}
function loadCover(b, mat) {
  if (!b.img || location.protocol === 'file:') return;
  coverLoad(b.img, im => { const t = new THREE.Texture(im); t.anisotropy = ANI; t.needsUpdate = true; mat.map = t; mat.needsUpdate = true; });
}
const coverSrc = b => b.img || coverCanvas(b, b.col).toDataURL();
const coverAlt = b => b.t + (b.img ? 'の表紙' : 'の表紙（イメージ）');
function coverCanvas(b, col) { const light = isLight(col); return canvas(300, 420, g => { g.fillStyle = col; g.fillRect(0, 0, 300, 420); g.strokeStyle = light ? '#9a3a2a' : '#d8b46a'; g.lineWidth = 3; g.strokeRect(16, 16, 268, 388); g.fillStyle = light ? '#2b2118' : '#f6eedc'; vText(g, b.t, 190, 50, 46, 300); g.fillStyle = light ? '#9a3a2a' : '#d8b46a'; vText(g, b.a, 90, 200, 24, 180); }); }
// 平台に置く本: data/hiraoki.js で店主が選んだ本があればそれを、なければ下の決まった本を置く
// ?hiraoki=preview のときは hiraoki.html で作った下書き（この端末に保存）を使う
const HIRA_DRAFT = /[?&]hiraoki=preview/.test(location.search) ? (() => { try { return JSON.parse(localStorage.getItem('komorebi-hiraoki-draft') || 'null'); } catch (e) { return null; } })() : null;
const HIRAOKI = HIRA_DRAFT || window.SHOP_HIRAOKI || {};
function findBook(t) { for (let gi = 0; gi < GN.length; gi++) { const bi = GENRES[GN[gi]].findIndex(b => b[0] === String(t).trim()); if (bi >= 0) return [gi, bi]; } return null; }
function displayTable(name, x, y, z, w, d, def) {
  table(x, y, z, w, d, 0.75);
  const rots = def.map(() => (rnd() - 0.5) * 0.3); // 並びが変わってもほかの場所の見た目が変わらないよう、乱数は決まった数だけ使う
  const own = ((HIRAOKI[name] || (name === 'おすすめの平台' && HIRAOKI['ラウンジの平台']) || {}).books || []).map(findBook).filter(Boolean).slice(0, def.length);
  const picks = own.length ? own : def.filter(([gi, bi]) => GN[gi] && GENRES[GN[gi]][bi]);
  picks.forEach(([gi, bi], i) => { const b = GENRES[GN[gi]][bi], bk = mkBook(b, GN[gi], PAL[(gi * 5 + bi * 3) % PAL.length]), col = bk.col; TABLE_T.add(b[0]);
    const per = Math.ceil(picks.length / 2), cx = x - w / 2 + (w / per) * (i % per + 0.5), cz = z + (i < per ? -d / 4 : d / 4);
    const cm = new THREE.MeshLambertMaterial({map: tex(coverCanvas(bk, col))}), m = put(scene, box(0.3, 0.04, 0.42), [pageM, pageM, cm, pageM, pageM, pageM], cx, y + 0.8, cz);
    loadCover(bk, cm);
    m.rotation.y = rots[i]; m.userData = {bk, flat: true, y0: y + 0.8, table: name}; feats.push(m); });
}

function sign(text, x, y, z, rot, s = 1, both = false) { const m = put(scene, signGeo, signMat(text), x, y, z); m.rotation.y = rot; m.scale.set(s, s, 1); if (both) sign(text, x - Math.sin(rot) * 0.01, y, z - Math.cos(rot) * 0.01, rot + Math.PI, s); return m; }
function rug(x, z, w, d, col, round) {
  const c = canvas(256, 256, (g, W, H) => { g.fillStyle = col; if (round) { g.beginPath(); g.arc(W / 2, H / 2, W / 2 - 2, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 6; g.beginPath(); g.arc(W / 2, H / 2, W / 2 - 22, 0, 7); g.stroke(); } else { g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 6; g.strokeRect(16, 16, W - 32, H - 32); } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({map: tex(c), transparent: !!round, alphaTest: round ? 0.5 : 0, polygonOffset: true, polygonOffsetFactor: -2}));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.012, z); scene.add(m);
}
function floorLamp(x, y, z) { put(scene, new THREE.CylinderGeometry(0.02, 0.02, 1.5, 8), dark, x, y + 0.75, z); put(scene, new THREE.CylinderGeometry(0.16, 0.22, 0.26, 16), new THREE.MeshBasicMaterial({color: 0xffe6b8}), x, y + 1.55, z); put(scene, new THREE.CylinderGeometry(0.18, 0.18, 0.03, 16), dark, x, y + 0.015, z); block(x - 0.2, x + 0.2, z - 0.2, z + 0.2, lvOf(y)); }

// 背もたれの高いベルベットのベンチ（純喫茶のボックス席）。rot=0 で +z を向いて座る
function bench(x, z, rot, w = 1.3) {
  const g = new THREE.Group();
  put(g, box(w, 0.42, 0.55), oakD, 0, 0.21, 0); put(g, box(w - 0.06, 0.1, 0.5), fabric, 0, 0.47, 0.01);
  put(g, box(w, 1.25, 0.1), oakD, 0, 0.62, -0.27); put(g, box(w - 0.08, 0.62, 0.06), fabric, 0, 0.86, -0.2);
  g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
  const side = Math.abs(Math.sin(rot)) > 0.5, hx = side ? 0.33 : w / 2, hz = side ? w / 2 : 0.33; block(x - hx, x + hx, z - hz, z + hz);
}
// 大理石の天板の小さなテーブル
function cafeTable(x, z, w, d, h = 0.72) { put(scene, box(w, 0.04, d), white, x, h, z); put(scene, box(0.08, h, 0.08), dark, x, h / 2, z); put(scene, box(0.5, 0.03, 0.5), dark, x, 0.015, z); block(x - w / 2, x + w / 2, z - d / 2, z + d / 2); }
// カウンターの丸いすつき
function stool(x, z) { put(scene, new THREE.CylinderGeometry(0.19, 0.19, 0.08, 16), fabric, x, 0.74, z); put(scene, new THREE.CylinderGeometry(0.03, 0.03, 0.7, 8), brass, x, 0.35, z); put(scene, new THREE.CylinderGeometry(0.2, 0.22, 0.03, 16), brass, x, 0.015, z); block(x - 0.2, x + 0.2, z - 0.2, z + 0.2); }
// サイフォン（ガラスの球と、上のロート）
function siphon(x, y, z) { put(scene, box(0.16, 0.02, 0.16), dark, x, y + 0.01, z); put(scene, new THREE.SphereGeometry(0.075, 14, 10), glass, x, y + 0.1, z); put(scene, new THREE.CylinderGeometry(0.05, 0.035, 0.16, 12), glass, x, y + 0.26, z); put(scene, new THREE.CylinderGeometry(0.004, 0.004, 0.28, 6), brass, x + 0.09, y + 0.15, z); }

// 店内の配置。ほかのファイル（季節・セール・CD・試し読み）は、ここの PLACES を見て物を置く
const PLACES = {
  hiraoki: {x: 0, z: 1.6, w: 2.4, d: 1.2},          // ① 店主のおすすめの平台（真ん中）
  sale: {x: -3.4, z: 1.6, w: 2.4, d: 1.1},           // ② Kindleセール・新刊の平台（左）
  cd: {x: 3.4, z: 1.6, w: 2.2, d: 1.1},              // ③ CDのおすすめ盤の平台（右）
  season: {x: 1.55, z: 8.6, w: 0.8, d: 0.36},        // 季節の飾り棚（入口の右の壁ぎわ）
  corner: {easel: [-2.7, 6.4, 1.15], stack: [-5.45, 0.26, 7.95]}, // 試し読みコーナー（ボックス席）
  listen: {x: 4.6, y: 1.09, z: 3.75},                // カウンターの端のレコードプレーヤー（試聴の一覧）
};

function layout() {
  // ===== 壁の書架（5段・背の高い棚） =====
  for (let i = 0; i < 7; i++) shelf(-X + 0.22, 0, -8.5 + 0.925 + i * 1.85, Math.PI / 2, Math.floor(i / 2), i, true);   // 西
  for (let i = 0; i < 7; i++) shelf(-6.475 + 0.925 + i * 1.85, 0, -Z + 0.22, 0, Math.floor(i / 2) + 1, i + 3, true);   // 北
  for (let i = 0; i < 6; i++) shelf(X - 0.22, 0, -8.5 + 0.925 + i * 1.85, -Math.PI / 2, Math.floor(i / 2) + 2, i + 5, true); // 東（南はカウンター）
  // ===== 島の書架（3段・背中合わせ。店の奥を見通せる高さ） =====
  [-3.3, 0, 3.3].forEach((xc, j) => [-6.075, -4.225, -2.375].forEach((z, k) => {
    shelf(xc + 0.19, 0, z, Math.PI / 2, j + k, j * 3 + k, 'mid');
    shelf(xc - 0.19, 0, z, -Math.PI / 2, j + k + 2, j * 3 + k + 1, 'mid');
  }));
  // ===== 平積み（本・本・CD）。②はセール（js/sale.js）、③はCD（js/cds.js）が置く =====
  const H = PLACES.hiraoki;
  displayTable('おすすめの平台', H.x, 0, H.z, H.w, H.d, [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [0, 1], [1, 1], [2, 1]]);
  rug(0, 1.6, 11.2, 3.0, '#6a1f22');
  pendant(0, 2.65, 1.6, CEIL, 1.1); // セールとCDの平台には看板を下げるので、ランプは真ん中だけ
  // ===== ボックス席（南西の窓ぎわ） =====
  [[-6.3, -4.6], [-3.95, -2.25]].forEach(([a, b]) => { bench(a, 7.95, Math.PI / 2); bench(b, 7.95, -Math.PI / 2); cafeTable((a + b) / 2, 7.95, 0.7, 0.9); pendant((a + b) / 2, 2.1, 7.95); });
  plant(-6.4, 0, 5.4, 0.8);
  // ===== 喫茶カウンター（南東） =====
  put(scene, box(0.6, 1.02, 4.8), oakD, 4.6, 0.51, 5.8); put(scene, box(0.78, 0.06, 4.9), oak, 4.55, 1.05, 5.8);
  put(scene, box(0.03, 0.03, 4.8), brass, 4.18, 0.2, 5.8); // 足かけの真鍮のバー
  block(4.2, 4.95, 3.4, 8.2);
  for (const z of [4.2, 5.1, 6.0, 6.9, 7.8]) stool(3.9, z);
  siphon(4.6, 1.08, 5.0); siphon(4.6, 1.08, 5.6); siphon(4.6, 1.08, 6.2);
  [4.4, 5.8, 7.2].forEach(z => pendant(4.6, 2.2, z, CEIL, 0.8));
  // うしろの飾り棚（カップと瓶）
  put(scene, box(0.45, 0.95, 5.4), oakD, X - 0.25, 0.475, 5.85); put(scene, box(0.5, 0.04, 5.5), oak, X - 0.26, 0.97, 5.85); block(X - 0.5, X, 3.1, 8.6);
  for (const y of [1.45, 1.9]) put(scene, box(0.3, 0.03, 5.4), oak, X - 0.17, y, 5.85);
  const cup = new THREE.CylinderGeometry(0.04, 0.03, 0.07, 10), btl = new THREE.CylinderGeometry(0.035, 0.035, 0.24, 10), bm = [M(0x3a5a2a), M(0x6a2a1a), M(0x8a6a2a)];
  for (let i = 0; i < 22; i++) { const z = 3.4 + i * 0.24; put(scene, cup, white, X - 0.17, 1.5, z); if (i % 2) put(scene, btl, bm[i % 3], X - 0.17, 2.04, z); }
  sign('珈琲と本', X - 0.04, 2.55, 5.85, -Math.PI / 2, 1.1);
  // ===== 入口のまわり =====
  allocateShelves(); // 看板や段の位置はまとめて描画する前に決める
  mergeStatic();
}

// 動かない物を材質ごとにまとめて描画を軽くする（見た目は変わらない）
function mergeGeos(list) {
  let nv = 0, ni = 0;
  for (const m of list) { const g = m.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  let vo = 0, io = 0;
  for (const m of list) {
    const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, n = P.count; nm.getNormalMatrix(m.matrixWorld);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); pos[(vo + i) * 3] = v.x; pos[(vo + i) * 3 + 1] = v.y; pos[(vo + i) * 3 + 2] = v.z;
      if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor[(vo + i) * 3] = v.x; nor[(vo + i) * 3 + 1] = v.y; nor[(vo + i) * 3 + 2] = v.z; }
      if (U) { uv[(vo + i) * 2] = U.getX(i); uv[(vo + i) * 2 + 1] = U.getY(i); }
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.getX(i) + vo; else for (let i = 0; i < n; i++) idx[io + i] = vo + i;
    vo += n; io += g.index ? g.index.count : n;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingSphere(); return geo;
}
function mergeStatic() {
  scene.updateMatrixWorld(true);
  const skip = new Set([...rows, ...feats, ...occluders]), byMat = new Map(), rowMat = new Map();
  scene.traverse(o => { if (!o.isMesh || skip.has(o) || Array.isArray(o.material) || o.userData.keep) return; if (!byMat.has(o.material)) byMat.set(o.material, []); byMat.get(o.material).push(o); });
  for (const r of rows) { if (!rowMat.has(r.material)) rowMat.set(r.material, []); rowMat.get(r.material).push(r); }
  for (const [mat, list] of byMat) { if (list.length < 2) continue; scene.add(new THREE.Mesh(mergeGeos(list), mat)); list.forEach(m => m.parent.remove(m)); }
  rows.length = 0;
  for (const [mat, list] of rowMat) {
    const m = new THREE.Mesh(mergeGeos(list), mat);
    m.userData.segs = list[0].userData.segs; m.userData.rowMats = list.map(r => r.matrixWorld.clone()); // 1段=三角形2枚
    scene.add(m); rows.push(m); list.forEach(r => r.parent.remove(r));
    const rec = BROWS.find(r => r.mat === mat); if (rec) rec.draw = m; // 裏を向いている段は描かないために覚えておく
  }
  // 壁も材質ごとにまとめる（窓は景色の絵がそれぞれ違うのでそのまま）
  const occ = new Map(), keepOcc = [];
  for (const o of occluders) { if (o.material.map) { keepOcc.push(o); continue; } if (!occ.has(o.material)) occ.set(o.material, []); occ.get(o.material).push(o); }
  occluders.length = 0; keepOcc.forEach(o => occluders.push(o));
  for (const [mat, list] of occ) { const m = new THREE.Mesh(mergeGeos(list), mat); scene.add(m); occluders.push(m); list.forEach(o => o.parent.remove(o)); }
}

// ---- 追加機能: 検索端末・ランキング・ガチャ・NPC ----
const ALL = GN.flatMap((g, gi) => GENRES[g].map((b, bi) => mkBook(b, g, PAL[(gi * 5 + bi * 3) % PAL.length])));
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const byTitle = t => ALL.find(b => b.t === t) || ((window.KOMOREBI || {}).extraItems || []).find(b => b.t === t); // extraItems: CDなど、本以外の商品
// ランキングは手入力のサンプル。本番では自サイトのクリック数などから作る想定
const RANKING = (window.SHOP_RANKING || []).map((r, i) => {
  if (typeof r === 'string') return byTitle(r);
  const hit = byTitle(r.title); if (hit) return hit;
  const b = mkBook([r.title, r.author, r.desc || '', (r.asin || '').trim(), {url: r.url || '', img: r.image || '', col: r.color || '', isbn: r.isbn || ''}], '売れ筋', PAL[(i * 7) % PAL.length]);
  ALL.push(b); return b;
}).filter(Boolean);
const RANK_TITLE = RAKUTEN ? '楽天ブックス 売れ筋ランキング' : PICKS ? (SRC.label || '今話題の本') : '店主おすすめランキング';
const RANK_LEAD = RAKUTEN ? `楽天ブックスで今売れている順です（${SRC.updated || ''} 更新・毎朝入れ替え）。` : PICKS ? `公開されているベストセラー情報をもとに、店主が選んだ話題の本です（${SRC.updated || ''} 更新・毎週入れ替え）。` : '店主が選んだ順位です。売上の順位ではありません。';
const props = [];
function prop(obj, action) { obj.traverse(m => { if (m.isMesh) { m.userData.action = action; props.push(m); } }); }
function screenTex(w, h, draw) { const c = canvas(w, h, draw); const t = tex(c); return new THREE.MeshBasicMaterial({map: t}); }
function label(g, text, x, y, size, color, align = 'left', weight = 700, fam = '"Zen Kaku Gothic New",sans-serif') { g.font = `${weight} ${size}px ${fam}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(text, x, y); }

function kiosk(x, y, z, rot) {
  const g = new THREE.Group();
  put(g, box(0.46, 1.0, 0.36), oak, 0, 0.5, 0);
  const mat = screenTex(512, 380, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#24465a'); gr.addColorStop(1, '#173041'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.strokeStyle = '#f6eedc'; c.lineWidth = 10; c.beginPath(); c.arc(256, 120, 44, 0, 7); c.stroke(); c.beginPath(); c.moveTo(288, 152); c.lineTo(330, 194); c.stroke(); label(c, '本をさがす', 256, 250, 58, '#f6eedc', 'center', 700, '"Shippori Mincho",serif'); label(c, '店にない本もネット書店で探せます', 256, 320, 26, '#bcd4e0', 'center', 400); });
  const fr = put(g, box(0.66, 0.5, 0.05), dark, 0, 1.22, 0.02); fr.rotation.x = -0.4;
  const s = put(g, new THREE.PlaneGeometry(0.6, 0.445), mat, 0, 1.22 + 0.01, 0.05); s.rotation.x = -0.4; s.position.z = 0.03 + 0.026;
  g.position.set(x, y, z); g.rotation.y = rot; scene.add(g); prop(g, openSearch);
  block(x - 0.35, x + 0.35, z - 0.35, z + 0.35, lvOf(y));
}

const rankC = document.createElement('canvas'); rankC.width = 1024; rankC.height = 576;
const rankT = tex(rankC), rankM = new THREE.MeshBasicMaterial({map: rankT});
let rankPage = 0, rankAt = 0;
function drawRank() {
  const g = rankC.getContext('2d'), w = 1024, h = 576;
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1b2b36'); gr.addColorStop(1, '#2c2219'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  if (rankPage < 2) {
    label(g, RANK_TITLE, 48, 62, RANK_TITLE.length > 10 ? 42 : 50, '#f6eedc', 'left', 700, '"Shippori Mincho",serif');
    label(g, (rankPage ? '6〜10位' : '1〜5位'), w - 48, 66, 24, '#bfae92', 'right', 400);
    g.fillStyle = '#d8b46a'; g.fillRect(48, 104, w - 96, 2);
    RANKING.slice(rankPage * 5, rankPage * 5 + 5).forEach((b, i) => {
      const y = 158 + i * 86, n = rankPage * 5 + i + 1;
      label(g, String(n), 92, y, n <= 3 ? 56 : 44, n <= 3 ? '#e8b85a' : '#d8cdb8', 'center', 700, '"Shippori Mincho",serif');
      g.fillStyle = b.col; g.fillRect(150, y - 34, 48, 68); g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2; g.strokeRect(150, y - 34, 48, 68);
      label(g, b.t, 226, y - 10, 38, '#f6eedc', 'left', 700, '"Shippori Mincho",serif');
      label(g, b.a + '　' + b.genre, 228, y + 26, 22, '#bfae92', 'left', 400);
    });
  } else {
    label(g, '店内のお楽しみ', 48, 62, 50, '#f6eedc', 'left', 700, '"Shippori Mincho",serif');
    g.fillStyle = '#d8b46a'; g.fillRect(48, 104, w - 96, 2);
    [['運命の一冊ガチャ', '入口の右。今日のあなたに合う一冊を引けます'], ['本の検索端末', '入口の左。店にない本もネット書店で探せます'], ['書店員に話しかける', '今日のおすすめを教えてくれます']].forEach(([a, b], i) => { label(g, a, 60, 180 + i * 130, 44, '#e8b85a', 'left', 700, '"Shippori Mincho",serif'); label(g, b, 62, 228 + i * 130, 26, '#d8cdb8', 'left', 400); });
  }
  rankT.needsUpdate = true;
}
function rankScreen(x, y, z, rot, w, hgt, hang) {
  const g = new THREE.Group();
  put(g, box(w + 0.12, hgt + 0.12, 0.08), dark, 0, 0, -0.03);
  put(g, new THREE.PlaneGeometry(w, hgt), rankM, 0, 0, 0.015);
  if (hang) [-1, 1].forEach(s => put(g, new THREE.CylinderGeometry(0.01, 0.01, hang), dark, s * w * 0.4, hgt / 2 + hang / 2, -0.03));
  else { const yl = y; put(g, box(0.1, yl - hgt / 2, 0.1), dark, 0, -yl / 2 - hgt / 4, -0.03); block(x - 0.35, x + 0.35, z - 0.35, z + 0.35, lvOf(y - 1.5)); }
  g.position.set(x, y, z); g.rotation.y = rot; scene.add(g); prop(g, openRanking);
}

let handle = null, spinUntil = 0;
function gachaMachine(x, y, z, rot) {
  const g = new THREE.Group();
  put(g, box(0.7, 0.95, 0.6), M(0xb8603a), 0, 0.475, 0);
  put(g, box(0.74, 0.05, 0.64), oak, 0, 0.97, 0);
  put(g, new THREE.SphereGeometry(0.34, 20, 14), glass, 0, 1.33, 0);
  const cols = [0xe8b85a, 0x8aa0a8, 0x7a2e2a, 0x3d5a3a, 0xf2ece0, 0x2f4a6b];
  for (let i = 0; i < 14; i++) put(g, new THREE.SphereGeometry(0.06, 10, 8), M(cols[i % 6]), (Math.sin(i * 2.3) * 0.2), 1.08 + (i % 4) * 0.07, Math.cos(i * 1.7) * 0.18);
  handle = new THREE.Group(); put(handle, box(0.26, 0.05, 0.05), M(0xf2ece0), 0, 0, 0); handle.position.set(0, 0.62, 0.32); g.add(handle);
  put(g, new THREE.CylinderGeometry(0.07, 0.07, 0.04, 16), M(0xf2ece0), 0, 0.62, 0.31).rotation.x = Math.PI / 2;
  const lab = put(g, new THREE.PlaneGeometry(0.6, 0.14), signMat('運命の一冊'), 0, 0.84, 0.302);
  g.position.set(x, y, z); g.rotation.y = rot; scene.add(g); prop(g, openGacha);
  block(x - 0.4, x + 0.4, z - 0.4, z + 0.4, lvOf(y));
}

// NPC
const npcs = [];
function person(o) {
  const g = new THREE.Group(), skin = M(o.skin || 0xf0d2b4);
  const legs = [-1, 1].map(s => { const l = new THREE.Group(); put(l, box(0.12, 0.78, 0.14), M(o.pants), 0, -0.39, 0); l.position.set(s * 0.09, 0.8, 0); g.add(l); return l; });
  put(g, new THREE.CylinderGeometry(0.18, 0.21, 0.62, 14), M(o.shirt), 0, 1.1, 0);
  const arms = [-1, 1].map(s => { const a = new THREE.Group(); put(a, box(0.09, 0.56, 0.1), M(o.shirt), 0, -0.27, 0); put(a, new THREE.SphereGeometry(0.05, 8, 6), skin, 0, -0.57, 0); a.position.set(s * 0.25, 1.38, 0); g.add(a); return a; });
  put(g, new THREE.SphereGeometry(0.13, 16, 12), skin, 0, 1.56, 0);
  const hair = put(g, new THREE.SphereGeometry(0.138, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), M(o.hair), 0, 1.575, -0.012);
  if (o.staff) { put(g, box(0.34, 0.56, 0.03), M(0x3d5a3a), 0, 1.02, 0.2); put(g, box(0.08, 0.04, 0.01), M(0xf6f2ea), 0.08, 1.22, 0.22); }
  if (o.bag) put(arms[0], box(0.24, 0.28, 0.08), M(0xc9a878), 0, -0.72, 0);
  g.position.set(o.x, o.y, o.z); g.rotation.y = o.ry || 0; scene.add(g);
  const n = {...o, g, legs, arms, i: 0, wait: Math.random() * 3, ph: Math.random() * 6, talkUntil: 0};
  prop(g, () => talk(n)); npcs.push(n);
}
function updateNPC(dt, now) {
  for (const n of npcs) {
    const p = n.g.position;
    if (n.talkUntil > now) { n.g.rotation.y = Math.atan2(cam.position.x - p.x, cam.position.z - p.z); pose(n, 0); continue; }
    if (!n.path) { pose(n, 0); n.arms[0].rotation.x = Math.sin(now / 900 + n.ph) * 0.15; continue; }
    if (n.wait > 0) { n.wait -= dt; pose(n, 0); continue; }
    const [tx, tz] = n.path[n.i], dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d < 0.05) { n.i = (n.i + 1) % n.path.length; n.wait = Math.random() < 0.6 ? 1 + Math.random() * 4 : 0; continue; }
    const st = Math.min(d, (n.speed || 0.8) * dt); p.x += dx / d * st; p.z += dz / d * st;
    const want = Math.atan2(dx, dz); let diff = want - n.g.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); n.g.rotation.y += diff * Math.min(1, dt * 8);
    n.ph += dt * 7; pose(n, 1);
  }
}
function pose(n, k) { const s = Math.sin(n.ph) * 0.5 * k; n.legs[0].rotation.x = s; n.legs[1].rotation.x = -s; n.arms[0].rotation.x = -s * 0.8; n.arms[1].rotation.x = s * 0.8; }
let talking = null;
function talk(n) {
  talking = n; n.talkUntil = performance.now() + 8000;
  $('tname').textContent = n.name; const row = $('trow'); row.innerHTML = '';
  const btn = (text, fn, dark) => { const b = document.createElement('button'); b.className = 'sbtn' + (dark ? ' dark' : ''); b.textContent = text; b.addEventListener('click', fn); row.appendChild(b); };
  if (n.recommend) {
    const b = ALL[Math.floor(Math.random() * ALL.length)];
    $('ttext').textContent = `いらっしゃいませ。今日のおすすめは『${b.t}』（${b.a}）です。${b.d}`;
    btn('詳しく見る', () => { closeTalk(); openPanel(b); }, true);
  } else $('ttext').textContent = n.lines[Math.floor(Math.random() * n.lines.length)];
  if (n.recommend) EXT.talkButtons.forEach(([text, fn]) => btn(text, () => { closeTalk(); fn(n); }));
  btn('とじる', closeTalk);
  $('talk').classList.add('open');
}
function closeTalk() { $('talk').classList.remove('open'); if (talking) talking.talkUntil = 0; talking = null; }

// モーダル
function openModal(html) { $('mbody').innerHTML = html; $('modal').classList.add('open'); }
function closeModal() { $('modal').classList.remove('open'); }
const openAttr = b => ALL.includes(b) ? `data-open="${ALL.indexOf(b)}"` : `data-item="${esc(b.t)}"`; // 本以外（CDなど）はタイトルで開く
const bookRow = (b, extra = '', no = '') => `<li>${no ? `<span class="no">${no}</span>` : ''}<span class="sw" style="background:${esc(b.col)}"></span><span class="tt"><b>${esc(b.t)}</b><span>${esc(b.a)}・${esc(b.genre)}${extra}</span></span><span class="acts"><button class="sbtn" ${openAttr(b)}>詳しく</button><a class="sbtn dark" href="${esc(buyUrl(b))}" target="_blank" rel="noopener sponsored">${b.url ? '楽天' : 'Amazon'}</a></span></li>`;
function openSearch() {
  openModal(`<h3>本の検索</h3><p class="lead">店内の本は棚まで案内します。店にない本も、ネット書店で探せます。</p><input id="q" type="search" placeholder="タイトル・著者名を入力" autocomplete="off" enterkeyhint="search"><ul class="res" id="qr"></ul><p class="disc">${esc(DISC)}</p>`);
  const q = $('q'); q.addEventListener('input', () => renderSearch(q.value)); renderSearch('');
  if (!matchMedia('(pointer:coarse)').matches) setTimeout(() => q.focus(), 30);
}
function renderSearch(raw) {
  const q = raw.trim(), r = $('qr');
  if (!q) { r.innerHTML = `<li><span class="tt"><span>店内には ${ALL.length} 冊あります。例: ${esc(ALL.slice(0, 3).map(b => b.a.split('・')[0]).join('、'))}</span></span></li>`; return; }
  const hits = ALL.filter(b => b.t.includes(q) || b.a.includes(q));
  const ext = hits.length ? '店にない版や関連書籍も見つかります' : 'この本は店頭にありません。ネット書店で探せます';
  const amz = `<li><span class="tt"><b>「${esc(q)}」をネット書店で探す</b><span>${ext}</span></span><span class="acts">${RAKUTEN ? `<a class="sbtn dark" href="${esc(rakutenSearch(q))}" target="_blank" rel="noopener sponsored">楽天ブックス</a>` : ''}<a class="sbtn${RAKUTEN ? '' : ' dark'}" href="${esc(kindleSearch(q))}" target="_blank" rel="noopener sponsored">AmazonでKindle</a></span></li>`;
  r.innerHTML = hits.slice(0, 20).map(b => bookRow(b, `・${esc(b.genre)}の棚`).replace('<span class="acts">', `<span class="acts"><button class="sbtn" data-go="${esc(b.genre)}">棚へ行く</button>`.repeat(spots[b.genre] ? 1 : 0))).join('') + amz;
}
function openRanking() { openModal(`<h3>${RANK_TITLE}</h3><p class="lead">${esc(RANK_LEAD)}</p><ul class="res">${RANKING.map((b, i) => bookRow(b, '', i + 1)).join('')}</ul><p class="disc">${esc(DISC)}</p>`); }
const FORTUNE = [['大吉', '思いきって、分厚い一冊に手を伸ばす日。'], ['中吉', '昔読んだ本を、もう一度ひらくと良い日。'], ['小吉', '短い話をひとつ、寝る前に。'], ['吉', '帯の言葉に、ヒントがあります。'], ['末吉', '気になった本は、リストに入れておくと吉。']];
function openGacha() {
  spinUntil = performance.now() + 1000;
  openModal(`<h3>運命の一冊</h3><div class="fortune"><p class="lead">ハンドルを回しています…</p></div>`);
  setTimeout(() => {
    if (!$('modal').classList.contains('open')) return;
    const b = ALL[Math.floor(Math.random() * ALL.length)], f = FORTUNE[Math.floor(Math.random() * FORTUNE.length)];
    $('mbody').innerHTML = `<h3>運命の一冊</h3><div class="fortune"><div class="lv">${f[0]}</div><p class="lead">${esc(f[1])}</p><img src="${esc(coverSrc(b))}" alt="${esc(coverAlt(b))}"><b>${esc(b.t)}</b><div class="lead">${esc(b.a)}</div><div class="acts" style="justify-content:center"><button class="sbtn" data-open="${ALL.indexOf(b)}">詳しく</button><a class="sbtn dark" href="${esc(buyUrl(b))}" target="_blank" rel="noopener sponsored">${buyLabel(b)}</a><button class="sbtn" data-gacha="1">もう一回</button></div></div><p class="disc">${esc(DISC)}</p>`;
  }, 1000);
}

// あとで買うリスト（この端末のブラウザにだけ保存）
let WL = []; try { WL = JSON.parse(localStorage.getItem('komorebi-list')) || []; } catch (e) {}
function saveWL() { try { localStorage.setItem('komorebi-list', JSON.stringify(WL.map(b => ({t: b.t, a: b.a, d: b.d, asin: b.asin, url: b.url, img: b.img, col: b.col, genre: b.genre, kind: b.kind})))); } catch (e) {} $('wln').textContent = WL.length; }
// 本の情報ごと保存しているので、棚が入れ替わって店から消えた本もリストに残る。CDなどは別ファイルで足されるので、お店が開いてからもう一度ひもづける
const WL0 = WL;
const bindWL = () => WL0.map(t => byTitle(typeof t === 'string' ? t : t && t.t) || (t && typeof t === 'object' && t.t && t.kind !== 'cd' ? (ALL.includes(t) || ALL.push(t), t) : null)).filter(Boolean);
WL = bindWL();
document.getElementById('wln').textContent = WL.length;
function openWishlist() {
  openModal(`<h3>あとで買うリスト</h3><p class="lead">このブラウザにだけ保存されます。</p><ul class="res">${WL.length ? WL.map(b => bookRow(b).replace('<span class="acts">', `<span class="acts"><button class="sbtn" data-rm="${esc(b.t)}">外す</button>`)).join('') : '<li><span class="tt"><span>まだ入っていません。本を手に取って「あとで買う」を押すと、ここに並びます。</span></span></li>'}</ul><p class="disc">${esc(DISC)}</p>`);
}

function features() {
  kiosk(-2.2, 0, 4.3, 0.35);
  rankScreen(4.6, 1.75, 2.9, -Math.PI / 2, 1.3, 0.73, 0); // カウンターの北の端に立てる
  gachaMachine(2.75, 0, 8.25, -2.02);
  drawRank();
  person({name: '店主', staff: true, recommend: true, shirt: 0xf2ece0, pants: 0x2a1e16, hair: 0x6a6a6a, x: 5.75, y: 0, z: 5.6, ry: -Math.PI / 2, lines: []});
  person({name: '書店員', staff: true, recommend: true, shirt: 0xe9dcc0, pants: 0x3a3430, hair: 0x2a1e16, x: -5.0, y: 0, z: -7.8, path: [[-5.0, -7.8], [5.0, -7.8], [5.0, -0.2], [-5.0, -0.2]], speed: 0.5});
  person({name: '買い物客', shirt: 0x8aa0a8, pants: 0x3a3a46, hair: 0x2a1e16, bag: true, x: -1.65, y: 0, z: -6.4, path: [[-1.65, -6.4], [-1.65, -0.4], [1.65, -0.4], [1.65, -6.4]], speed: 0.55, lines: ['小さい店だけど、棚をじっくり見ると発見があるんです。', '気になる本は、ホイールやピンチで寄ると表紙までよく見えますよ。', '入口のガチャ、もう回しました？']});
  person({name: '買い物客', shirt: 0x3d5a3a, pants: 0x2a2a2a, hair: 0x5a3a22, x: 3.35, y: 0, z: 5.1, ry: Math.PI / 2, lines: ['（コーヒーの香りを楽しんでいるようだ）', 'ここのナポリタンが好きで、本を買うついでに寄るんです。']});
}

// ---- 操作 ----
const keys = {}, ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const hl = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false}));
let hovered = null, drag = null, moveStick = null;
const rowFrame = new THREE.Object3D(); scene.add(rowFrame);
addEventListener('keydown', e => { if (e.code === 'Escape') { closeModal(); closePanel(); closeTalk(); return; } if (e.target.tagName === 'INPUT') return; keys[e.code] = true; });
addEventListener('keyup', e => { keys[e.code] = false; if (e.key === 'Meta') clearKeys(); }); // Macは⌘を押している間ほかのキーのkeyupが来ないことがある
// 別のタブやウィンドウに移ると keyup / pointerup が届かず「押しっぱなし」のまま歩き続けるので、焦点が外れたら入力を全部はなす
function clearKeys() { for (const k in keys) keys[k] = false; }
function releaseAll() {
  clearKeys();
  if (moveStick) { moveStick = null; stick.style.display = 'none'; knob.style.transform = ''; }
  if (drag) { drag = null; cv.style.cursor = ''; }
  pinch = null; tpos.clear(); pinchRest.clear();
}
addEventListener('blur', releaseAll); addEventListener('pagehide', releaseAll); addEventListener('contextmenu', clearKeys);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
function pick(cx, cy, far = 7 * Math.min(2.5, zoom)) {
  ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, cam); ray.far = far;
  for (const h of ray.intersectObjects([...rows, ...feats, ...occluders, ...props])) {
    const o = h.object;
    if (o.userData.action) return {o, action: o.userData.action};
    if (o.userData.flat) return {o, bk: o.userData.bk};
    if (!o.userData.segs) return null;
    const px = h.uv.x * CW, py = h.uv.y * CH, s = o.userData.segs.find(s => px >= s.x0 && px <= s.x1);
    if (s && py <= s.h) return {o, s, bk: s.bk, frame: o.userData.rowMats && o.userData.rowMats[Math.floor(h.faceIndex / 2)]};
  }
  return null;
}
function setHover(p) {
  if (hovered && hovered.o.userData.flat) hovered.o.position.y = hovered.o.userData.y0;
  hl.parent && hl.parent.remove(hl); hovered = p; cv.classList.toggle('hover', !!p);
  if (!p || p.action) return;
  if (p.o.userData.flat) { p.o.position.y = p.o.userData.y0 + 0.05; return; }
  const w = (p.s.x1 - p.s.x0) / PXM, h = p.s.h / PXM; hl.scale.set(w, h, 1);
  hl.position.set(((p.s.x0 + p.s.x1) / 2 / CW - 0.5) * PW, -PH / 2 + h / 2, 0.004);
  if (p.frame) { p.frame.decompose(rowFrame.position, rowFrame.quaternion, rowFrame.scale); rowFrame.add(hl); } else p.o.add(hl); // まとめた棚は段ごとの位置から光らせる
}
// 本やCDにマウスを乗せると、タイトルを大きく表示する（背の文字が小さくても分かるように）
const tip = document.createElement('div'); tip.style.cssText = 'position:fixed;z-index:2;pointer-events:none;max-width:320px;padding:6px 12px;border-radius:10px;background:rgba(43,33,24,.92);color:#fbf6ec;font:700 15px/1.4 "Zen Kaku Gothic New",sans-serif;box-shadow:0 6px 18px rgba(40,25,10,.25);display:none'; document.body.appendChild(tip);
function showTip(b, x, y) { if (!b) { tip.style.display = 'none'; return; } tip.innerHTML = `${esc(b.t)}<br><span style="font-weight:400;font-size:13px;opacity:.85">${esc(b.a)}</span>`; tip.style.display = 'block'; tip.style.left = Math.min(x + 16, innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = (y + 18) + 'px'; }
cv.addEventListener('pointerleave', () => showTip(null));
const stick = document.getElementById('stick'), knob = stick.firstElementChild;
cv.addEventListener('pointerdown', e => {
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  const p = {id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now()};
  if (e.pointerType === 'touch') { tpos.set(e.pointerId, {...p}); if (startPinch(p)) return; } // ピンチ用の位置は別の入れ物に（同じものを使うと見回しの移動量が毎回0になり、スマホで視点が回らなかった）
  if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.4 && !moveStick) { moveStick = {...p, dx: 0, dy: 0}; stick.style.display = 'block'; stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; }
  else drag = p;
});
cv.addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') { const t = tpos.get(e.pointerId); if (t) { t.x = e.clientX; t.y = e.clientY; } if (pinch && (e.pointerId === pinch.a || e.pointerId === pinch.b)) { movePinch(); return; } if (pinchRest.has(e.pointerId)) return; }
  if (moveStick && e.pointerId === moveStick.id) { let dx = e.clientX - moveStick.sx, dy = e.clientY - moveStick.sy; const l = Math.hypot(dx, dy), m = 45; if (l > m) { dx *= m / l; dy *= m / l; } moveStick.dx = dx / m; moveStick.dy = dy / m; knob.style.transform = `translate(${dx}px,${dy}px)`; return; }
  if (drag && e.pointerId === drag.id) { const k = 0.0045 / zoom; yaw -= (e.clientX - drag.x) * k; pitch = Math.max(-1.3, Math.min(1.3, pitch - (e.clientY - drag.y) * k)); drag.x = e.clientX; drag.y = e.clientY; cv.style.cursor = 'grabbing'; }
  else if (e.pointerType === 'mouse') { focusX = e.clientX; focusY = e.clientY; setHover(pick(e.clientX, e.clientY)); showTip(hovered && hovered.bk, e.clientX, e.clientY); }
});
// スマホでは指が太いので、ちょうどの場所に何もなければ、まわり（約12〜24px）も探す
function pickNear(x, y, touch) { let p = pick(x, y); if (p || !touch) return p; for (const r of [12, 24]) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; if ((p = pick(x + Math.cos(a) * r, y + Math.sin(a) * r))) return p; } return null; }
function tapAt(e) { const p = pickNear(e.clientX, e.clientY, e.pointerType !== 'mouse'); if (p && p.action) { p.action(); return; } if (p) { setHover(p); openPanel(p.bk); } else if (panel.classList.contains('open')) closePanel(); }
function up(e) {
  tpos.delete(e.pointerId);
  if (pinchRest.delete(e.pointerId)) return;
  if (pinch && (e.pointerId === pinch.a || e.pointerId === pinch.b)) { pinchRest.add(e.pointerId === pinch.a ? pinch.b : pinch.a); pinch = null; return; } // 指を1本はなしても、残りの指では動かさない（急に見回さないように）
  if (moveStick && e.pointerId === moveStick.id) { const ms = moveStick; moveStick = null; stick.style.display = 'none'; knob.style.transform = ''; if (e.type === 'pointerup' && Math.hypot(ms.dx, ms.dy) < 0.15 && performance.now() - ms.t < 400) tapAt(e); return; }
  if (drag && e.pointerId === drag.id) { const tap = Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 8 && performance.now() - drag.t < 400; drag = null; cv.style.cursor = ''; if (tap && e.type === 'pointerup') tapAt(e); }
}
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('lostpointercapture', up); // 指やマウスを取りこぼしたときも止める
if (COARSE) tip.style.font = '700 18px/1.4 "Zen Kaku Gothic New",sans-serif';
if (COARSE) document.getElementById('hint').textContent = '左側をなぞって歩く ・ 右側をなぞって見回す ・ ピンチで寄る ・ 本や人をタップ';
// スマホ: 画面の真ん中の印を本に向けると、その本を光らせてタイトルを大きく出す（背の文字が小さくても読めるように）
let aimAt = 0, aimBk = null;
function aimCheck(now) {
  if (!COARSE || now - aimAt < 150) return; aimAt = now;
  const busy = drag || moveStick || panel.classList.contains('open') || $('modal').classList.contains('open');
  const p = busy ? null : pick(innerWidth / 2, innerHeight / 2, 4 * Math.min(2.5, zoom)), bk = p && p.bk || null;
  if (bk === aimBk) return; aimBk = bk;
  if (!busy) setHover(bk ? p : null);
  if (!bk) { tip.style.display = 'none'; return; }
  showTip(bk, 0, 0); tip.style.left = Math.max(8, (innerWidth - tip.offsetWidth) / 2) + 'px'; tip.style.top = (innerHeight / 2 + 16) + 'px';
}

const panel = document.getElementById('panel'), $ = id => document.getElementById(id);
let cur = null;
function openPanel(b) {
  EXT.panelHooks.forEach(f => f(b));
  cur = b; closeModal();
  const cd = b.kind === 'cd'; // CDはジャケット（正方形）
  $('pcover').src = cd && b.jacket ? b.jacket().toDataURL() : coverSrc(b); $('pcover').alt = cd ? b.t + 'のジャケット（イメージ）' : coverAlt(b); $('pcover').style.height = cd ? 'auto' : '';
  if ($('pnote')) $('pnote').textContent = cd ? '購入はAmazonのページで行います。リンク先はAmazonのミュージック（CD）の検索結果です。' : b.url ? '購入は楽天ブックスのページで行います。' : b.asin ? '購入はAmazonのページで行います。リンク先はAmazonの商品ページです。' : '購入はAmazonのページで行います。リンク先はKindleストアの検索結果です。';
  $('ptitle').textContent = b.t; $('pauthor').textContent = b.a; $('pgenre').textContent = b.genre; $('pdesc').textContent = b.d;
  $('pbuy').href = buyUrl(b); $('pbuy').textContent = buyLabel(b); syncWLBtn(); panel.classList.add('open'); $('hint').style.opacity = 0;
}
function syncWLBtn() { $('pwl').textContent = cur && WL.some(x => x.t === cur.t) ? 'リストに入っています（外す）' : 'あとで買うリストに入れる'; }
$('pwl').addEventListener('click', () => { if (!cur) return; const i = WL.findIndex(x => x.t === cur.t); if (i >= 0) WL.splice(i, 1); else WL.push(byTitle(cur.t) || cur); saveWL(); syncWLBtn(); });
$('pdisc').textContent = DISC;
if (RAKUTEN) { $('sub').textContent = `楽天ブックスの売れ筋を毎朝入れ替え（${SRC.updated || ''}）`; $('pcredit').hidden = false; }
if (PICKS) { $('sub').textContent = `今話題の本を毎週入れ替え（${SRC.updated || ''}）`; $('pcredit').hidden = false; $('pcredit').textContent = '書影: openBD（版元ドットコム）／Google ブックス'; }
function closePanel() { panel.classList.remove('open'); setHover(null); }
$('close').addEventListener('click', closePanel);
$('wl').addEventListener('click', openWishlist);
$('mclose').addEventListener('click', closeModal);
$('modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
$('mbody').addEventListener('click', e => {
  const t = e.target.closest('[data-open],[data-item],[data-go],[data-rm],[data-gacha]'); if (!t) return;
  if (t.dataset.open) openPanel(ALL[+t.dataset.open]);
  else if (t.dataset.item) { const b = byTitle(t.dataset.item); if (b) openPanel(b); }
  else if (t.dataset.go) goShelf(t.dataset.go);
  else if (t.dataset.rm) { WL = WL.filter(b => b.t !== t.dataset.rm); saveWL(); openWishlist(); }
  else if (t.dataset.gacha) openGacha();
});
function goShelf(g) { const s = spots[g]; if (!s) return; cam.position.set(s.x + Math.sin(s.rot) * 2.0, s.y + 1.6, s.z + Math.cos(s.rot) * 2.0); gy = s.y; yaw = s.rot; pitch = 0.05; setZoom(1, null, null, true); closeModal(); }
function go() { setZoom(1, null, null, true); cam.position.set(START[0], 1.6, START[1]); gy = 0; yaw = 0; pitch = 0.04; }
if ($('home')) $('home').addEventListener('click', go);

function hit(x, z) { const r = 0.3, fy = 0; return blocks.some(b => x > b[0] - r && x < b[1] + r && z > b[2] - r && z < b[3] + r) || npcs.some(n => Math.abs(n.g.position.y - fy) < 1 && Math.hypot(n.g.position.x - x, n.g.position.z - z) < 0.5); }
function tryMove(nx, nz) { const g = groundAt(nx, nz); if (g === null || hit(nx, nz)) return false; cam.position.x = nx; cam.position.z = nz; gy = g; return true; }
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; applyFov(); }
// ---- ズーム（PC: ホイール・トラックパッドのピンチ・＋/−キー、スマホ: 2本指のピンチ、どちらも右の＋/−ボタン） ----
// 画角（fov）を狭めて寄る。歩かずに遠くの棚の本も大きく見られる。マウスや指の真ん中にあるものが動かないように向きも少し直す
let zoom = 1, zoomT = 1, zAnchor = null, focusX = innerWidth / 2, focusY = innerHeight / 2, pinch = null;
const ZMAX = 4, tpos = new Map(), pinchRest = new Set();
const baseFov = () => innerWidth / innerHeight < 0.8 ? 58 : 66; // 縦長のスマホでは少し寄って、棚や本を大きく見せる
function applyFov() { cam.fov = 2 * Math.atan(Math.tan(baseFov() * Math.PI / 360) / zoom) * 180 / Math.PI; cam.updateProjectionMatrix(); }
function setZoom(z, x, y, now) { zoomT = Math.max(1, Math.min(ZMAX, z)); zAnchor = x == null ? null : {x, y}; if (now) { zoom = zoomT; applyFov(); syncZoomUI(); } }
function stepZoom(dt) {
  if (Math.abs(zoomT - zoom) < 0.002) { if (zoom !== zoomT) { zoom = zoomT; applyFov(); syncZoomUI(); } return; }
  const t0 = Math.tan(cam.fov * Math.PI / 360);
  zoom += (zoomT - zoom) * Math.min(1, dt * 14); applyFov();
  if (zAnchor) { // 寄る前と後で、マウス（指）の下に見えていた方向がずれないように向きを直す
    const t1 = Math.tan(cam.fov * Math.PI / 360), nx = zAnchor.x / innerWidth * 2 - 1, ny = 1 - zAnchor.y / innerHeight * 2;
    yaw += Math.atan(nx * t1 * cam.aspect) - Math.atan(nx * t0 * cam.aspect);
    pitch = Math.max(-1.3, Math.min(1.3, pitch - Math.atan(ny * t1) + Math.atan(ny * t0)));
  }
  syncZoomUI();
}
function startPinch(p) {
  // すでに1本目の指があるとき、2本目でピンチにする（歩いている途中の右手は今までどおり見回し）
  let other = null;
  if (drag && drag.id !== p.id && tpos.has(drag.id)) { other = drag.id; drag = null; }
  else if (moveStick && Math.hypot(moveStick.dx, moveStick.dy) < 0.3 && p.t - moveStick.t < 600) { other = moveStick.id; moveStick = null; stick.style.display = 'none'; knob.style.transform = ''; }
  if (other == null) return false;
  const a = tpos.get(other); pinch = {a: other, b: p.id, d0: Math.max(20, Math.hypot(a.x - p.x, a.y - p.y)), z0: zoomT};
  return true;
}
function movePinch() {
  const a = tpos.get(pinch.a), b = tpos.get(pinch.b); if (!a || !b) return;
  setZoom(pinch.z0 * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d0, (a.x + b.x) / 2, (a.y + b.y) / 2);
}
cv.addEventListener('wheel', e => {
  e.preventDefault();
  const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
  setZoom(zoomT * Math.exp(-d * (e.ctrlKey ? 0.012 : 0.0016)), e.clientX, e.clientY); // ctrlKey: トラックパッドのピンチ
}, {passive: false});
// Safari（Mac）のトラックパッドのピンチ
let gz = 1;
cv.addEventListener('gesturestart', e => { e.preventDefault(); gz = zoomT; });
cv.addEventListener('gesturechange', e => { e.preventDefault(); if (!pinch && !tpos.size) setZoom(gz * e.scale, e.clientX, e.clientY); });
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey) return;
  if (e.key === '+' || e.key === '=' || e.key === ';') setZoom(zoomT * 1.4);
  else if (e.key === '-') setZoom(zoomT / 1.4);
  else if (e.key === '0') setZoom(1);
});
const zui = document.createElement('div'); zui.id = 'zoomui';
zui.innerHTML = '<button class="hbtn" id="zin" aria-label="ズームイン（寄る）">＋</button><button class="hbtn" id="zout" aria-label="ズームアウト（引く）">－</button><button class="hbtn" id="zreset" aria-label="ズームを戻す">等倍</button>';
document.body.appendChild(zui);
$('zin').addEventListener('click', () => setZoom(zoomT * 1.5)); $('zout').addEventListener('click', () => setZoom(zoomT / 1.5)); $('zreset').addEventListener('click', () => setZoom(1));
function syncZoomUI() { $('zreset').style.display = zoom > 1.04 ? '' : 'none'; $('zreset').textContent = '×' + zoom.toFixed(1) + ' 戻す'; $('zout').disabled = zoomT <= 1; $('zin').disabled = zoomT >= ZMAX; }
syncZoomUI();
addEventListener('resize', resize);

let last = performance.now();
function loop(now) {
  if (COARSE && now - last < 30) { requestAnimationFrame(loop); return; } // スマホは1秒30コマまでにして、電池と発熱をおさえる
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  updateShelfRows(now);
  let f = 0, s = 0;
  if (keys.KeyW || keys.ArrowUp) f += 1; if (keys.KeyS || keys.ArrowDown) f -= 1;
  if (keys.KeyD) s += 1; if (keys.KeyA) s -= 1;
  if (keys.ArrowLeft) yaw += 1.8 * dt / zoom; if (keys.ArrowRight) yaw -= 1.8 * dt / zoom;
  if (moveStick) { f -= moveStick.dy; s += moveStick.dx; }
  if (f || s) {
    const sp = 3 * dt * (keys.ShiftLeft ? 1.8 : 1), sn = Math.sin(yaw), cs = Math.cos(yaw), p = cam.position;
    const dx = (-sn * f + cs * s) * sp, dz = (-cs * f - sn * s) * sp;
    tryMove(p.x + dx, p.z); tryMove(p.x, p.z + dz);
  }
  cam.position.y += (gy + 1.6 - cam.position.y) * Math.min(1, dt * 12);
  stepZoom(dt);
  updateNPC(dt, now);
  for (const f of SHOP3D.onFrame) f(dt, now);
  aimCheck(now);
  if (talking && (talking.g.position.distanceTo(cam.position) > 5)) closeTalk();
  if (now - rankAt > 6000) { rankAt = now; rankPage = (rankPage + 1) % 3; drawRank(); }
  if (handle && spinUntil > now) handle.rotation.z += dt * 14;
  cam.rotation.set(pitch, yaw, 0);
  renderer.render(scene, cam);
  requestAnimationFrame(loop);
}

// ---- 追加機能（js/extras.js）とのつなぎ ----
// extras.js は KOMOREBI.ready(api => …) で店内に物を置いたり、書店員の会話や本のパネルにボタンを足したりできます
const EXT = window.KOMOREBI = {ready: f => EXT.started ? f(API) : EXT.inits.push(f), started: false, inits: [], talkButtons: [], panelHooks: [], extraItems: []};
const API = EXT.api = {PLACES, START, CEIL, brass, groundAt, openAttr, THREE, renderer, scene, cam, blocks, ALL, RANKING, GN, spots, feats, props, rows, FH, F3, H3, put, box, canvas, tex, M, oak, oakD, white, dark, fabric, fabric2, block, prop, sign, sofa, table, plant, rug, pendant, person, vText, label, mergeGeos, coverCanvas, openPanel, openModal, closeModal, goShelf, esc, DISC, amazonUrl, kindleSearch, musicSearch, $, hiraoki: HIRAOKI, hiraokiDraft: !!HIRA_DRAFT};

function previewBadge() { const d = document.createElement('div'); d.textContent = '平台の下書きをプレビュー中（この画面だけの表示です）'; d.style.cssText = 'position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:50;background:#b0432f;color:#fff;padding:6px 14px;border-radius:16px;font-size:13px;pointer-events:none'; document.body.appendChild(d); }

// 別ファイルの機能（js/visitors.js など）がお店の3D空間に入れるようにする窓口
const SHOP3D = window.SHOP3D = {scene, cam, FH, onFrame: [], get ground() { return gy; }, get yaw() { return yaw; }};
// フォントの読み込みと、ページのすべてのスクリプト（CDコーナーなど）がそろってから開店する
const domReady = new Promise(r => document.readyState === 'loading' ? addEventListener('DOMContentLoaded', r) : r());
Promise.all([domReady, document.fonts ? Promise.race([document.fonts.load('700 30px "Shippori Mincho"'), new Promise(r => setTimeout(r, 2500))]).catch(() => {}) : null]).then(() => {
  building(); layout(); features(); allocateShelves(); // 隠し扉の棚など、あとから作る棚も含めて本を割り当てる
  if (HIRA_DRAFT) previewBadge(); EXT.started = true; EXT.inits.forEach(f => f(API)); WL = bindWL(); $('wln').textContent = WL.length; resize(); $('load').remove(); requestAnimationFrame(loop);
});
}
