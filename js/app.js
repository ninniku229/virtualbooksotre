{
const CFG = window.SHOP_CONFIG || {};
const ASSOC_TAG = (CFG.associateTag || '').trim();
const DISC = CFG.disclosure || 'Amazonのアソシエイトとして、当サイトは適格販売により収入を得ています。';
const GENRES = {};
const SRC = window.SHOP_SOURCE || {}, RAKUTEN = SRC.name === 'rakuten', PICKS = SRC.name === 'picks';
for (const [g, list] of Object.entries(window.SHOP_BOOKS || {})) GENRES[g] = list.map(b => [b.title, b.author, b.desc || '', (b.asin || '').trim(), {url: b.url || '', img: b.image || '', col: b.color || '', isbn: b.isbn || ''}]);
const GN = Object.keys(GENRES);
const PAL = ['#f2ece0','#1f2f4a','#c9b48a','#7a2e2a','#e8e2d4','#3d5a3a','#d8cdb8','#2f4a6b','#b8603a','#f4f0e6','#5a4a3a','#8aa0a8','#e9dcc0','#2a2a2a'];
const kindleSearch = q => 'https://www.amazon.co.jp/s?k=' + encodeURIComponent(q) + '&i=digital-text' + (ASSOC_TAG ? '&tag=' + encodeURIComponent(ASSOC_TAG) : '');
const rakutenAff = url => SRC.affiliateId ? 'https://hb.afl.rakuten.co.jp/hgc/' + encodeURIComponent(SRC.affiliateId) + '/?pc=' + encodeURIComponent(url) + '&m=' + encodeURIComponent(url) : url;
const rakutenSearch = q => rakutenAff('https://books.rakuten.co.jp/search?sitem=' + encodeURIComponent(q));
// CD（3FのCDコーナー）は、Amazonの「ミュージック」の検索結果へ
const musicSearch = q => 'https://www.amazon.co.jp/s?k=' + encodeURIComponent(q) + '&i=popular' + (ASSOC_TAG ? '&tag=' + encodeURIComponent(ASSOC_TAG) : '');
const amazonUrl = b => b.asin ? 'https://www.amazon.co.jp/dp/' + encodeURIComponent(b.asin) + (ASSOC_TAG ? '?tag=' + encodeURIComponent(ASSOC_TAG) : '') : b.kind === 'cd' ? musicSearch(b.t + ' ' + b.a) : kindleSearch(b.t + ' ' + b.a);
// 売っている場所: 楽天のデータから来た本は楽天ブックスへ（楽天の規約）、それ以外はAmazonへ
const buyUrl = b => b.url || amazonUrl(b);
const buyLabel = b => b.url ? '楽天ブックスで見る' : b.kind === 'cd' ? 'AmazonでCDを見る' : b.isbn ? 'Amazonで見る' : 'AmazonでKindle版を見る';
const mkBook = (b, g, col) => ({t: b[0], a: b[1], d: b[2], asin: b[3], url: b[4].url, img: b[4].img, col: b[4].col || col, isbn: b[4].isbn, genre: g});
const FH = 4.5, CEIL = 9, X = 10, Z = 14;
// 3F（CDコーナー）: メインホールの天井の上。床の高さ F3、天井まで H3
const F3 = FH * 2, H3 = 4.2;
// 高さから何階か（0=1F, 1=2F, 2=3F）。当たり判定の階分けに使う
const lvOf = y => y > F3 - 2.2 ? 2 : y > 2.2 ? 1 : 0;

const cv = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({canvas: cv, antialias: true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
const ANI = renderer.capabilities.getMaxAnisotropy();
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf1ebe1);
scene.fog = new THREE.Fog(0xf1ebe1, 24, 58);
const cam = new THREE.PerspectiveCamera(66, 1, 0.05, 80);
cam.rotation.order = 'YXZ';
let yaw = 0, pitch = 0.08, gy = 0;
cam.position.set(0, 1.6, 12.3);

const M = c => new THREE.MeshLambertMaterial({color: c});
const oak = M(0xd2aa7c), oakD = M(0xb88e62), white = M(0xf6f2ea), fabric = M(0x8e9a86), fabric2 = M(0xc9b9a0), leaf = M(0x6f9a5a), leaf2 = M(0x86ad6a), pot = M(0xece6da), dark = M(0x4a4038);
const glass = new THREE.MeshLambertMaterial({color: 0xd6ecf0, transparent: true, opacity: 0.22, depthWrite: false});
const pageM = M(0xeee4cc), slabM = new THREE.MeshLambertMaterial({color: 0xf6f2ea, emissive: 0x302b24});
const geoC = {};
const box = (w, h, d) => geoC[w + ',' + h + ',' + d] || (geoC[w + ',' + h + ',' + d] = new THREE.BoxGeometry(w, h, d));
function put(parent, geo, mat, x, y, z) { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); parent.add(o); return o; }
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function tex(c, rx = 1, ry = 1) { const t = new THREE.CanvasTexture(c); t.anisotropy = ANI; if (rx !== 1 || ry !== 1) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); } return t; }
function vText(g, s, x, y, size, maxH) { const step = Math.min(size * 1.08, maxH / s.length); g.font = `700 ${Math.min(size, step)}px "Shippori Mincho",serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; [...s].forEach((ch, i) => { g.save(); g.translate(x, y + step * (i + .5)); if ('ー・…「」'.includes(ch)) g.rotate(Math.PI / 2); g.fillText(ch, 0, 0); g.restore(); }); }
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ---- 建物 ----
// 店は4つの区画でできています（xは東が+、zは南が+。入口は南）。
//   メインホール  x -10〜10,  z -14〜14 … 吹き抜け・大木・ラウンジ・カフェ（2階建て）
//   西の書庫      x -26〜-10, z -14〜14 … 書架が路地のように入り組む。2階に回廊と、ホール2階へ渡る橋
//   北の小部屋    x -10〜10,  z -30〜-14 … 小さな部屋が扉でつながる。いちばん奥に「星の小部屋」
//   隠し書斎      x -22〜-12, z -21〜-14 … 書庫の北の壁の「本棚の扉」の奥
const blocks = [], occluders = [];
const block = (x0, x1, z0, z1, lv) => blocks.push([x0, x1, z0, z1, lv]);
const planks = canvas(512, 512, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(${30 + (i * 3) % 6},${42 + (i * 7) % 10}%,${64 + (i * 13) % 7}%)`; g.fillRect(0, i * 64, w, 64); g.fillStyle = 'rgba(90,60,30,.18)'; g.fillRect(0, i * 64, w, 2); g.fillRect(((i * 197) % 400) + 50, i * 64, 2, 64); } });
function floorPlane(x0, x1, z0, z1, y, tint) { const w = x1 - x0, d = z1 - z0; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({map: tex(planks, w / 4, d / 4), color: tint || 0xffffff})); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); scene.add(m); return m; }
const SLABS = [[-X, X, -Z, -6], [-X, X, 6, Z], [-X, -4, -6, 6], [4, 5.6, -6, 6], [8, X, -6, 6], [5.6, 8, -6, -3]];
// 歩ける床 [x0, x1, z0, z1, 高さ]
const FLOORS = [
  [-X, X, -Z, Z, 0], [-26, -X, -Z, Z, 0], [-X, X, -30, -Z, 0], [-22, -12, -21, -Z, 0],
  ...SLABS.map(r => [...r, FH]),
  [-26, -22, -Z, 3, FH],     // 書庫の2階回廊
  [-22, -X, -1, 1, FH],      // 回廊とホール2階をつなぐ橋
  // 3F（CDコーナー）。2F→3Fの階段の上は吹き抜けにする
  [-X, 8, -Z, Z, F3], [8, X, -Z, -3, F3], [8, X, 6, Z, F3],
];
// 階段 [x0, x1, z0, z1, 下端のz, 上端のz, 下端の高さ]
const RAMPS = [[5.6, 8, -3, 6, 6, -3, 0], [-26, -23.6, 3, 12, 12, 3, 0], [8, X, -3, 6, -3, 6, FH]];
const inRect = (x, z, r) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3];
const onFloor = (x, z, y) => FLOORS.some(f => f[4] === y && inRect(x, z, f));
const inStair = (x, z, y = 0) => RAMPS.some(r => r[6] === y && inRect(x, z, r));
function groundAt(x, z, y) {
  // 階段は、いま立っている高さの近くのものだけ効く（2Fの床下や3Fの床下の階段に引っかからない）
  for (const r of RAMPS) if (inRect(x, z, r) && y >= r[6] - 0.7 && y <= r[6] + FH + 0.7) return r[6] + Math.max(0, Math.min(FH, FH * (r[4] - z) / (r[4] - r[5])));
  let best = null;
  for (const f of FLOORS) if (inRect(x, z, f) && f[4] <= y + 2.2 && (best === null || f[4] > best)) best = f[4];
  return best;
}

const wallM = M(0xf3ede3), DOOR = 2.7;
const segBlock = (axis, c, a, b, lv) => { if (b - a < 0.01) return; if (axis === 'x') block(c - 0.06, c + 0.06, a, b, lv); else block(a, b, c - 0.06, c + 0.06, lv); };
function doorTrim(axis, c, a, b, hi, y0) {
  const P = (m, w, y, h) => axis === 'x' ? put(scene, box(0.16, h, w), oak, c, y, m) : put(scene, box(w, h, 0.16), oak, m, y, c);
  P(a - 0.05, 0.1, y0 + hi / 2, hi); P(b + 0.05, 0.1, y0 + hi / 2, hi); P((a + b) / 2, b - a + 0.2, y0 + hi + 0.06, 0.12);
}
// 壁。axis 'x' は x=c に沿って z が a〜b、'z' は z=c に沿って x が a〜b。ops は開口部 [a, b, 下, 上]
function wallLine(axis, c, a, b, y0, y1, ops = [], mat = wallM, opt = {}) {
  const t = opt.t || 0.06, sorted = [...ops].sort((p, q) => p[0] - q[0]);
  const piece = (pa, pb, ya, yb) => { if (pb - pa < 0.01 || yb - ya < 0.01) return; const m = (pa + pb) / 2, L = pb - pa, h = yb - ya;
    const o = axis === 'x' ? put(scene, box(t, h, L), mat, c, (ya + yb) / 2, m) : put(scene, box(L, h, t), mat, m, (ya + yb) / 2, c); if (!opt.noOcc) occluders.push(o); };
  let p = a;
  for (const [oa, ob, lo, hi] of sorted) { piece(p, oa, y0, y1); piece(oa, ob, y0, Math.max(y0, lo)); piece(oa, ob, Math.min(y1, hi), y1); if (opt.trim && lo <= y0 + 0.01) doorTrim(axis, c, oa, ob, hi - y0, y0); p = ob; }
  piece(p, b, y0, y1);
  if (opt.noBlock) return;
  for (const [L, lv] of [[0, 0], [FH, 1], [F3, 2]]) {
    if (y0 > L + 0.1 || y1 < L + 1.9) continue;
    let q = a;
    for (const [oa, ob, lo, hi] of sorted) if (lo <= L + 0.1 && hi >= L + 1.9) { segBlock(axis, c, q, oa, lv); q = ob; }
    segBlock(axis, c, q, b, lv);
  }
}
// 窓の外の景色。見ている人の時刻に合わせて、朝・昼・夕方・夜の空に変わる
const SKIES = {
  night: {sky: ['#0d1630', '#1b2847', '#2b3452'], tree: 'rgba(18,28,30,.85)', stars: true, hemi: 0.82, sun: 0.0},
  dawn: {sky: ['#62729e', '#e7aa8c', '#f7dab6'], tree: 'rgba(70,92,72,.65)', hemi: 0.9, sun: 0.25},
  day: {sky: ['#bcdcec', '#e6f0ee', '#f4efe2'], tree: 'rgba(110,150,90,.55)', hemi: 0.95, sun: 0.45},
  evening: {sky: ['#95b9d6', '#f2d3a6', '#f6c68e'], tree: 'rgba(96,120,78,.6)', hemi: 0.93, sun: 0.38},
  dusk: {sky: ['#36457a', '#d97c5c', '#f2a86c'], tree: 'rgba(48,50,46,.75)', hemi: 0.87, sun: 0.15},
};
function skyNow(d = new Date()) { const h = d.getHours() + d.getMinutes() / 60; return h < 4.5 || h >= 19.5 ? 'night' : h < 6.5 ? 'dawn' : h < 16 ? 'day' : h < 17.5 ? 'evening' : 'dusk'; }
function drawWindow(g, w, h, k) {
  const S = SKIES[k], gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, S.sky[0]); gr.addColorStop(.7, S.sky[1]); gr.addColorStop(1, S.sky[2]); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  if (S.stars) { let sd = 9; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; g.fillStyle = 'rgba(255,246,220,.85)'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(r() * w, r() * h * 0.6, 0.8 + r() * 1.4, 0, 7); g.fill(); } }
  g.fillStyle = S.tree; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(i * 64 + 20, h - 40 + (i % 3) * 10, 60 + (i % 4) * 14, 0, 7); g.fill(); }
  g.fillStyle = '#9c7a56'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10); g.fillRect(0, 0, 10, h); g.fillRect(w / 2 - 5, 0, 10, h);
}
let skyKey = skyNow();
const winC = canvas(512, 576, (g, w, h) => drawWindow(g, w, h, skyKey)), winTex = [], LIGHT = {};
function applySky() { // 時間帯が変わったら窓と光を描きかえる（数分ごとに確認）
  const k = skyNow(); if (k === skyKey && LIGHT.done) return; skyKey = k; LIGHT.done = true;
  drawWindow(winC.getContext('2d'), winC.width, winC.height, k); winTex.forEach(t => { t.needsUpdate = true; });
  if (LIGHT.hemi) { LIGHT.hemi.intensity = SKIES[k].hemi; LIGHT.sun.intensity = SKIES[k].sun; }
}
// 窓の壁（ry はこちら向きの回転）。歩いて抜けられないよう、両方の階に当たり判定も置く
function winWall(axis, c, a, b, y0, y1, ry, rx, rY, lvs = [0, 1]) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(b - a, y1 - y0), new THREE.MeshBasicMaterial({map: (winTex[winTex.length] = tex(winC, rx, rY))}));
  if (axis === 'x') m.position.set(c, (y0 + y1) / 2, (a + b) / 2); else m.position.set((a + b) / 2, (y0 + y1) / 2, c);
  m.rotation.y = ry; scene.add(m); occluders.push(m); lvs.forEach(lv => segBlock(axis, c, a, b, lv));
}
const slats = canvas(256, 256, (g, w, h) => { g.fillStyle = '#e9dcc6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(32,40%,${70 + (i % 3) * 3}%)`; g.fillRect(i * 32 + 4, 0, 22, h); } });
function ceilPlane(x0, x1, z0, z1, y, mat) { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat || new THREE.MeshLambertMaterial({map: tex(slats, (x1 - x0) / 2, 1)})); m.rotation.x = Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); scene.add(m); return m; }
function rail(x0, x1, z0, z1, y = FH) { const w = Math.max(0.04, x1 - x0), d = Math.max(0.04, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; put(scene, new THREE.BoxGeometry(w, 1.0, d), glass, cx, y + 0.5, cz); put(scene, new THREE.BoxGeometry(w + 0.04, 0.06, d + 0.04), oakD, cx, y + 1.02, cz); }
function stairs(x, w, zb, zt, y0 = 0) { // zb(下端)から zt(上端)へ上る階段。y0 は下端の高さ
  const n = 18, run = (zb - zt) / n, s = Math.sign(zb - zt);
  for (let i = 0; i < n; i++) put(scene, box(w, 0.06, Math.abs(run)), oak, x, y0 + (i + 1) * FH / n - 0.03, zb - (i + 0.5) * run);
  const L = Math.hypot(zb - zt, FH), ang = Math.atan2(FH, Math.abs(zb - zt)) * s;
  [x - w / 2 + 0.02, x + w / 2 - 0.02].forEach(xx => { const st = put(scene, new THREE.BoxGeometry(0.06, 0.32, L), oakD, xx, y0 + FH / 2 - 0.1, (zb + zt) / 2); st.rotation.x = ang; const g = put(scene, new THREE.BoxGeometry(0.02, 0.9, L), glass, xx, y0 + FH / 2 + 0.5, (zb + zt) / 2); g.rotation.x = ang; const r = put(scene, new THREE.BoxGeometry(0.06, 0.06, L), oakD, xx, y0 + FH / 2 + 0.97, (zb + zt) / 2); r.rotation.x = ang; });
}
const globe = new THREE.MeshBasicMaterial({color: 0xfff3dc}), globeG = new THREE.SphereGeometry(0.26, 18, 12);
function pendant(x, y, z, top, s = 1) { const m = put(scene, globeG, globe, x, y, z); m.scale.setScalar(s); put(scene, new THREE.CylinderGeometry(0.008, 0.008, top - y), dark, x, (top + y) / 2, z); }
const dl = new THREE.MeshBasicMaterial({color: 0xfff6e2}), dg = new THREE.CircleGeometry(0.12, 16);
function downlight(x, y, z) { const d = new THREE.Mesh(dg, dl); d.rotation.x = Math.PI / 2; d.position.set(x, y, z); scene.add(d); }
// 部屋の壁の内側に貼る色付きの内張り（当たり判定なし）
function liner(x0, x1, z0, z1, h, mat, doors = {}) {
  const o = 0.05, opt = {t: 0.02, noBlock: true, noOcc: true}, D = k => (doors[k] || []).map(([a, b]) => [a, b, 0, DOOR]);
  wallLine('z', z0 + o, x0, x1, 0, h, D('N'), mat, opt); wallLine('z', z1 - o, x0, x1, 0, h, D('S'), mat, opt);
  wallLine('x', x0 + o, z0, z1, 0, h, D('W'), mat, opt); wallLine('x', x1 - o, z0, z1, 0, h, D('E'), mat, opt);
}
// 出入口の位置（棚を置かない場所にも使う）
const DOORS = {
  hallW: [[-11.55, -9.95], [-0.45, 1.15], [6.95, 8.55]],  // ホール西の壁 → 書庫（z）
  hallN: [[-1.7, -0.1], [5.7, 7.3]],                      // ホール北の壁 → 小部屋（x）
  bridge: [-1.1, 1.1],                                    // ホール2階 → 橋（z）
  secret: [-18.32, -16.48],                               // 書庫の北の壁の本棚の扉（x）
  nA: [-20.5, -18.9], nB: [-27.5, -25.9],                 // x=-3.33 の壁（z）
  nC: [-17.35, -15.65], nD: [-25, -23.3],                 // x=3.33 の壁（z）
  nE: [-8, -6.3],                                         // z=-22 の壁（x）
};
let secretBlk = null;
// メインホールの天井（2F→3Fの階段の上だけ抜く）
const HALL_CEIL = [[-X, 8, -Z, Z], [8, X, -Z, -3], [8, X, 6, Z]];
const NW = 4.4; // 北の小部屋の天井の高さ

function building() {
  floorPlane(-X, X, -Z, Z, 0); floorPlane(-26, -X, -Z, Z, 0, 0xf4ece0); floorPlane(-22, -12, -21, -Z, 0, 0xc9a07a);
  FLOORS.filter(f => f[4] === FH).forEach(r => { floorPlane(r[0], r[1], r[2], r[3], FH); const w = r[1] - r[0], d = r[3] - r[2]; const s = put(scene, new THREE.BoxGeometry(w, 0.28, d), slabM, (r[0] + r[1]) / 2, FH - 0.15, (r[2] + r[3]) / 2); occluders.push(s); });
  FLOORS.filter(f => f[4] === F3).forEach(r => { const m = floorPlane(r[0], r[1], r[2], r[3], F3, 0xfff6ea); occluders.push(m); });
  const op = (list, lo = 0, hi = DOOR) => list.map(([a, b]) => [a, b, lo, hi]);
  // メインホール: 東と南は大きな窓、西と北は奥の区画への出入口つきの壁
  winWall('x', X, -Z, Z, 0, CEIL, -Math.PI / 2, 7, 2);
  winWall('z', Z, -X, X, 0, CEIL, Math.PI, 5, 2);
  wallLine('x', -X - 0.03, -Z, Z, 0, FH, op(DOORS.hallW), wallM, {trim: true});
  wallLine('x', -X - 0.03, -Z, Z, FH, CEIL, [[...DOORS.bridge, FH, FH + 2.6]]);
  wallLine('z', -Z - 0.03, -X, X, 0, FH, op(DOORS.hallN), wallM, {trim: true});
  wallLine('z', -Z - 0.03, -X, X, FH, CEIL);
  HALL_CEIL.forEach(r => ceilPlane(...r, CEIL)); // 2F→3Fの階段の上は空けておく
  // 3F（CDコーナー）: 東と南は窓、西と北は壁
  winWall('x', X, -Z, Z, F3, F3 + H3, -Math.PI / 2, 7, 1, [2]);
  winWall('z', Z, -X, X, F3, F3 + H3, Math.PI, 5, 1, [2]);
  winTex.slice(-2).forEach(t => { t.repeat.y = 0.62; t.offset.y = 0.38; }); // 3Fの窓は空が多めに見える
  wallLine('x', -X - 0.03, -Z, Z, F3, F3 + H3); wallLine('z', -Z - 0.03, -X, X, F3, F3 + H3);
  ceilPlane(-X, X, -Z, Z, F3 + H3);
  // 階段の穴のふち（床の厚み）
  put(scene, box(0.12, 0.3, 9), oakD, 8 - 0.06, F3 - 0.15, 1.5); put(scene, box(2, 0.3, 0.12), oakD, 9, F3 - 0.15, -3 - 0.06);
  // 西の書庫: 西の上半分と南は窓、北の壁に本棚の扉
  wallLine('x', -26, -Z, Z, 0, FH); winWall('x', -26, -Z, Z, FH, CEIL, Math.PI / 2, 7, 1, [1]);
  winWall('z', Z, -26, -X, 0, CEIL, Math.PI, 4, 2);
  wallLine('z', -Z - 0.03, -26, -X, 0, FH, [[...DOORS.secret, 0, 1.9]]); wallLine('z', -Z - 0.03, -26, -X, FH, CEIL);
  segBlock('z', -Z - 0.03, DOORS.secret[0], DOORS.secret[1], 0); secretBlk = blocks[blocks.length - 1]; // 扉が開くまでは通れない
  ceilPlane(-26, -X, -Z, Z, CEIL);
  // 北の小部屋: 天井の低い小部屋が扉でつながる
  wallLine('x', -X, -30, -Z, 0, NW); wallLine('x', X, -30, -Z, 0, NW);
  wallLine('z', -30, -3.33, X, 0, NW); winWall('z', -30, -X, -3.33, 0, NW, 0, 2, 1, [0]);
  wallLine('x', -3.33, -30, -Z, 0, NW, op([DOORS.nA, DOORS.nB]), wallM, {trim: true});
  wallLine('x', 3.33, -30, -Z, 0, NW, op([DOORS.nC, DOORS.nD]), wallM, {trim: true});
  wallLine('z', -22, -X, X, 0, NW, op([DOORS.nE]), wallM, {trim: true});
  ceilPlane(-X, X, -30, -Z, NW);
  // 隠し書斎
  const green = M(0x55704f);
  wallLine('x', -22, -21, -Z, 0, 3.2, [], green); wallLine('x', -12, -21, -Z, 0, 3.2, [], green); wallLine('z', -21, -22, -12, 0, 3.2, [], green);
  wallLine('z', -Z - 0.09, -22, -12, 0, 3.2, [[...DOORS.secret, 0, 1.9]], green, {t: 0.02, noBlock: true, noOcc: true});
  ceilPlane(-22, -12, -21, -Z, 3.2, M(0x7a5a40));
  // ダウンライト（ホール1F天井・回廊の下・小部屋）
  for (let x = -8; x <= 8; x += 4) for (let z = -12; z <= 12; z += 4) if (onFloor(x, z, FH) && !inStair(x, z)) downlight(x, FH - 0.55, z);
  for (let x = -7.5; x <= 7.5; x += 5) for (let z = -11; z <= 11; z += 5.5) downlight(x, F3 + H3 - 0.3, z); // 3F
  for (let z = -12; z <= 2; z += 4) downlight(-24, FH - 0.55, z);
  for (const x of [-6.7, 0, 6.7]) for (const z of [-18, -26]) downlight(x, NW - 0.3, z);
  // 照明
  LIGHT.hemi = new THREE.HemisphereLight(0xfff8ee, 0xc8ab88, 0.95); scene.add(LIGHT.hemi);
  const sun = LIGHT.sun = new THREE.DirectionalLight(0xfff0d8, 0.45); sun.position.set(10, 12, 6); scene.add(sun);
  applySky(); setInterval(applySky, 3 * 60 * 1000);
  [[0, 6.6, 0], [-6, 3, -6], [-6, 7.5, 9], [-18, 7, 0], [0, 3.6, -22], [-4, F3 + 3, -6], [3, F3 + 3, 6]].forEach(p => { const L = new THREE.PointLight(0xffe2b8, 0.5, 18, 1.5); L.position.set(...p); scene.add(L); });
  const lamp = new THREE.PointLight(0xffc880, 0.7, 9, 1.5); lamp.position.set(-17, 2.6, -17.5); scene.add(lamp);
  // 吹き抜けのペンダント
  [[-2, 6.8, -3], [2, 7.3, -2], [-1.5, 7.6, 2.5], [2.2, 6.9, 3.4], [0, 6.4, 0]].forEach(([x, y, z]) => pendant(x, y, z, CEIL));
  // 書庫の路地の上のペンダント
  for (const x of [-11.5, -14.4, -17.4, -20.25]) for (const z of [-9, -3, 5, 11]) pendant(x, 6.2 + ((x * 3 + z) % 3 + 3) % 3 * 0.35, z, CEIL, 0.8);
  // 吹き抜け・回廊・橋の手すり
  rail(-4, 4, -6, -6); rail(-4, 4, 6, 6); rail(-4, -4, -6, 6); rail(4, 4, -6, 6);
  rail(5.6, 5.6, -3, 6); rail(8, 8, -3, 6); rail(5.6, 8, 6, 6);
  rail(-22, -22, -Z, -1); rail(-22, -22, 1, 3); rail(-23.6, -22, 3, 3);
  rail(-22, -X, -1, -1); rail(-22, -X, 1, 1);
  rail(8, 8, -3, 6, F3); rail(8, X, -3, -3, F3); // 3Fの階段の穴
  // 階段（ホールの右側と、書庫の西の奥）。2F→3Fは窓ぎわを折り返して上る
  stairs(6.8, 2.4, 6, -3);
  stairs(9, 2.0, -3, 6, FH);
  stairs(-24.8, 2.4, 12, 3); // 登り口の前に2mの余裕をとる
  architecture();
}

// ---- 木の建築: 縦格子（ルーバー）・重ねた天井の格子・やわらかい間接光 ----
// 細い木材を重ねて、壁の上部と天井を包む（実在の建物の複製ではなく、木の格子の作風を参考にしたもの）
const slatM = M(0xdcb486), slatM2 = M(0xc99d6c), ledM = new THREE.MeshBasicMaterial({color: 0xfff0cc});
const glowM = new THREE.MeshBasicMaterial({map: tex(canvas(32, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#fbeedb'); gr.addColorStop(0.75, '#f7e2c0'); gr.addColorStop(1, '#fff4dc'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }))});
const q20 = v => Math.round(v * 20) / 20;
// 壁の前に縦格子。dir は部屋側の向き（+1/-1）。gaps: [a, b, この高さより上だけ格子（Infinityなら置かない）]
function louver(axis, c, a, b, y0, y1, dir, gaps = [], step = 0.13) {
  const gy0 = gaps.some(([, , t]) => isFinite(t)) ? Math.max(y0, ...gaps.filter(([, , t]) => isFinite(t)).map(([, , t]) => t)) : y0;
  // 通り抜ける開口（Infinity）は光る面も置かない。置くと壁に見えてすり抜けられてしまう
  const open = gaps.filter(([, , t]) => !isFinite(t)).sort((p, q) => p[0] - q[0]), segs = []; let from = a;
  open.forEach(([p, q]) => { if (p > from) segs.push([from, p]); from = Math.max(from, q); }); if (b > from) segs.push([from, b]);
  segs.forEach(([sa, sb]) => {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(sb - sa, y1 - gy0), glowM);
    if (axis === 'x') { pl.position.set(c + dir * 0.012, (gy0 + y1) / 2, (sa + sb) / 2); pl.rotation.y = dir * Math.PI / 2; } else { pl.position.set((sa + sb) / 2, (gy0 + y1) / 2, c + dir * 0.012); pl.rotation.y = dir > 0 ? 0 : Math.PI; }
    scene.add(pl);
  });
  for (let u = a + step / 2; u < b; u += step) {
    const hit = gaps.filter(([p, q]) => u > p - 0.12 && u < q + 0.12), lo = hit.length ? Math.max(y0, ...hit.map(g => g[2])) : y0; // 重なる開口はいちばん高いものに合わせる
    if (lo >= y1 - 0.1) continue;
    const hh = q20(y1 - lo);
    if (axis === 'x') put(scene, box(0.1, hh, 0.035), slatM, c + dir * 0.08, lo + hh / 2, u); else put(scene, box(0.035, hh, 0.1), slatM, u, lo + hh / 2, c + dir * 0.08);
  }
  // 格子の足もとに、間接照明の光の線
  segs.forEach(([sa, sb]) => { if (axis === 'x') put(scene, box(0.03, 0.025, sb - sa), ledM, c + dir * 0.15, y0 + 0.02, (sa + sb) / 2); else put(scene, box(sb - sa, 0.025, 0.03), ledM, (sa + sb) / 2, y0 + 0.02, c + dir * 0.15); });
}
// 天井に細い木の格子を2層に重ねる
function battens(x0, x1, z0, z1, y, fine = 0.32, coarse = 1.6) {
  const L = q20(z1 - z0), W = q20(x1 - x0);
  for (let x = x0 + fine / 2; x < x1; x += fine) put(scene, box(0.05, 0.08, L), slatM, x, y - 0.06, (z0 + z1) / 2);
  for (let z = z0 + coarse / 2; z < z1; z += coarse) put(scene, box(W, 0.14, 0.09), slatM2, (x0 + x1) / 2, y - 0.17, z);
}
// 吹き抜けのふちを包む短い縦格子
function fascia(axis, c, a, b, dir, skip = []) { for (let u = a + 0.06; u < b; u += 0.12) { if (skip.some(([p, q]) => u > p && u < q)) continue; if (axis === 'x') put(scene, box(0.08, 0.95, 0.03), slatM, c + dir * 0.06, FH - 0.37, u); else put(scene, box(0.03, 0.95, 0.08), slatM, u, FH - 0.37, c + dir * 0.06); } }
function architecture() {
  const door = (list, t = 3.0) => list.map(([a, b]) => [a, b, t]);
  // メインホール: 西と北の壁の上部（1Fは2階の床まで、2Fは天井まで）
  louver('x', -X, -Z, Z, 2.45, FH - 0.28, 1, door(DOORS.hallW));
  louver('x', -X, -Z, Z, FH + 2.45, CEIL, 1, [[...DOORS.bridge, FH + 3.0]]);
  louver('z', -Z, -X, X, 2.45, FH - 0.28, 1, door(DOORS.hallN));
  louver('z', -Z, -X, X, FH + 2.45, CEIL, 1);
  HALL_CEIL.forEach(r => battens(...r, CEIL));
  // 3F: 西と北の壁の上部の格子と、天井の格子
  louver('x', -X, -Z, Z, F3 + 2.3, F3 + H3, 1); louver('z', -Z, -X, X, F3 + 2.3, F3 + H3, 1);
  battens(-X, X, -Z, Z, F3 + H3, 0.32, 1.6);
  fascia('x', -4, -6, 6, 1); fascia('x', 4, -6, 6, -1); fascia('z', -6, -4, 4, 1, [[0.3, 3.3]]); // ランキングのモニターがつり下がる所は空ける fascia('z', 6, -4, 4, -1);
  // 西の書庫: 東と北の壁の上部、天井
  louver('x', -X - 0.06, -Z, Z, 2.45, CEIL, -1, [...door(DOORS.hallW), [-1.25, 1.25, Infinity]]);
  louver('z', -Z - 0.06, -26, -X, 2.45, CEIL, 1);
  battens(-26, -X, -Z, Z, CEIL);
  // 2階の床の裏（1Fの天井）にも格子
  FLOORS.filter(f => f[4] === FH).forEach(f => battens(f[0], f[1], f[2], f[3], FH - 0.28, 0.32, 1.6));
  // 北の小部屋: 壁の上部の格子と天井の格子（星の小部屋は星空のまま）
  const D = DOORS, rooms = [[-X, -3.33, -22, -Z, {E: [D.nA], N: [D.nE]}], [-3.33, 3.33, -22, -Z, {S: [D.hallN[0]], W: [D.nA], E: [D.nC]}], [3.33, X, -22, -Z, {S: [D.hallN[1]], W: [D.nC]}],
    [-X, -3.33, -30, -22, {S: [D.nE], E: [D.nB], noN: true}], [-3.33, 3.33, -30, -22, {W: [D.nB], E: [D.nD]}]];
  rooms.forEach(([x0, x1, z0, z1, d]) => {
    const g = k => door(d[k] || []);
    if (!d.noN) louver('z', z0 + 0.03, x0, x1, 2.45, NW - 0.25, 1, g('N'), 0.16);
    louver('z', z1 - 0.06, x0, x1, 2.45, NW - 0.25, -1, g('S'), 0.16);
    louver('x', x0 + 0.03, z0, z1, 2.45, NW - 0.25, 1, g('W'), 0.16);
    louver('x', x1 - 0.03, z0, z1, 2.45, NW - 0.25, -1, g('E'), 0.16);
  });
  battens(-X, 3.33, -30, -Z, NW, 0.32, 1.2); battens(3.33, X, -22, -Z, NW, 0.32, 1.2);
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
  const p = cam.position, MAX = COARSE ? 30 : 80, DIST = COARSE ? 9 : 13;
  const near = [];
  for (const r of BROWS) { if (!r.segs.length || Math.abs(r.pos.y - p.y) > 3) continue; const d = Math.hypot(r.pos.x - p.x, r.pos.z - p.z); if (d < DIST) near.push([d, r]); }
  near.sort((a, b) => a[0] - b[0]); const want = new Set(near.slice(0, MAX).map(x => x[1]));
  // ズーム中は、見ている段（PCはマウスの先、スマホは真ん中）だけ細かい絵に描き直して、表紙や背の文字をくっきりさせる
  if (zoom > 1.3) {
    const fp = pick(COARSE ? innerWidth / 2 : focusX, COARSE ? innerHeight / 2 : focusY, Math.min(20, 7 * zoom)), fr = fp && fp.o && BROWS.find(r => r.mat === fp.o.material);
    if (fr && fr.segs.length) { want.add(fr); if (!fr.hi) { dropRowTex(fr); buildRowTex(fr, true); hiRows = hiRows.filter(r => r !== fr); hiRows.push(fr); } }
  }
  while (hiRows.length > HI_MAX) { const r = hiRows.shift(); if (r.hi) dropRowTex(r); }
  for (const r of hiRows) want.add(r);
  for (const r of BROWS) if (r.tex && !want.has(r)) { dropRowTex(r); hiRows = hiRows.filter(x => x !== r); }
  let built = 0; for (const r of want) { if (r.tex) continue; buildRowTex(r); if (++built >= (COARSE ? 2 : 4)) break; }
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
    const rs = UNITS.filter(u => u.gi === k).flatMap(u => u.rows), pool = pools[k]; if (!rs.length || !pool.length) return;
    rs.forEach((r, n) => {
      let books;
      if (unique) books = pool.slice(Math.floor(n * pool.length / rs.length), Math.floor((n + 1) * pool.length / rs.length));
      else { books = []; for (let m = 0; m < 30; m++) books.push(pool[(n * 7 + m * 3) % pool.length]); }
      r.gi = k; r.segs.length = 0; layoutRow(books).forEach(sg => r.segs.push(sg));
      if (!unique) { const keep = []; let w = 0; for (const sg of r.segs) { if (sg.x1 > CW - 40) break; keep.push(sg); } r.segs.length = 0; keep.forEach(sg => r.segs.push(sg)); }
      r.mat.map = farTex(k); if (!r.pos) r.pos = r.mesh.getWorldPosition(new THREE.Vector3());
    });
  });
  for (const u of UNITS) { if (u.sign.material !== signMat(GN[u.gi])) u.sign.material = signMat(GN[u.gi]); if (u.tall === true && u.y === 0 && !spots[GN[u.gi]]) spots[GN[u.gi]] = {x: u.x, y: u.y, z: u.z, rot: u.rot}; }
}
const signCache = {};
function signMat(text) { return signCache[text] || (signCache[text] = new THREE.MeshLambertMaterial({map: tex(canvas(512, 80, (g, w, h) => { g.fillStyle = '#f7f1e6'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b2118'; g.font = '700 46px "Shippori Mincho",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2); }))})); }
const spots = {}, rows = [], rowGeo = new THREE.PlaneGeometry(PW, PH), signGeo = new THREE.PlaneGeometry(1.1, 0.17);
function shelf(x, y, z, rot, gi, sd, tall) {
  // 現実の書店の棚のように、どの段も手が届く高さにして本を並べる。いちばん下はストッカー（引き出し）
  // tall: true=背の高い壁・通路の棚（4段） / 'mid'=中くらいの棚（3段） / false=腰の高さの平台まわりの棚（2段）
  gi = ((gi % GN.length) + GN.length) % GN.length;
  const MID = tall === 'mid', n = tall === true ? 4 : MID ? 3 : 2, W = 1.8, D = 0.4, base = 0.36, rh = 0.42, top = base + n * rh, H = tall ? top + 0.24 : top + 0.03, g = new THREE.Group();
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
    const y0 = base + i * rh + 0.0175, mat = new THREE.MeshLambertMaterial({map: farTex(gi), alphaTest: 0.5});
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
  const own = ((HIRAOKI[name] || {}).books || []).map(findBook).filter(Boolean).slice(0, def.length);
  const picks = own.length ? own : def.filter(([gi, bi]) => GN[gi] && GENRES[GN[gi]][bi]);
  picks.forEach(([gi, bi], i) => { const b = GENRES[GN[gi]][bi], bk = mkBook(b, GN[gi], PAL[(gi * 5 + bi * 3) % PAL.length]), col = bk.col; TABLE_T.add(b[0]);
    const per = Math.ceil(picks.length / 2), cx = x - w / 2 + (w / per) * (i % per + 0.5), cz = z + (i < per ? -d / 4 : d / 4);
    const cm = new THREE.MeshLambertMaterial({map: tex(coverCanvas(bk, col))}), m = put(scene, box(0.3, 0.04, 0.42), [pageM, pageM, cm, pageM, pageM, pageM], cx, y + 0.8, cz);
    loadCover(bk, cm);
    m.rotation.y = rots[i]; m.userData = {bk, flat: true, y0: y + 0.8, table: name}; feats.push(m); });
}
function tree(x, z) { put(scene, new THREE.CylinderGeometry(0.18, 0.3, 6.5, 12), M(0x8a6a4a), x, 3.25, z); put(scene, new THREE.CylinderGeometry(0.9, 0.8, 0.5, 24), oakD, x, 0.25, z); [[0, 6.6, 0, 1.6], [1, 5.9, .4, 1.2], [-1, 6.0, -.3, 1.25], [.2, 7.4, -.6, 1.1], [-.3, 5.4, .9, 1.0]].forEach(([dx, dy, dz, r], i) => put(scene, new THREE.SphereGeometry(r, 16, 12), i % 2 ? leaf2 : leaf, x + dx, dy, z + dz)); block(x - .9, x + .9, z - .9, z + .9, 0); }

function sign(text, x, y, z, rot, s = 1, both = false) { const m = put(scene, signGeo, signMat(text), x, y, z); m.rotation.y = rot; m.scale.set(s, s, 1); if (both) sign(text, x - Math.sin(rot) * 0.01, y, z - Math.cos(rot) * 0.01, rot + Math.PI, s); return m; }
function rug(x, z, w, d, col, round) {
  const c = canvas(256, 256, (g, W, H) => { g.fillStyle = col; if (round) { g.beginPath(); g.arc(W / 2, H / 2, W / 2 - 2, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 6; g.beginPath(); g.arc(W / 2, H / 2, W / 2 - 22, 0, 7); g.stroke(); } else { g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 6; g.strokeRect(16, 16, W - 32, H - 32); } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({map: tex(c), transparent: !!round, alphaTest: round ? 0.5 : 0, polygonOffset: true, polygonOffsetFactor: -2}));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.012, z); scene.add(m);
}
function floorLamp(x, y, z) { put(scene, new THREE.CylinderGeometry(0.02, 0.02, 1.5, 8), dark, x, y + 0.75, z); put(scene, new THREE.CylinderGeometry(0.16, 0.22, 0.26, 16), new THREE.MeshBasicMaterial({color: 0xffe6b8}), x, y + 1.55, z); put(scene, new THREE.CylinderGeometry(0.18, 0.18, 0.03, 16), dark, x, y + 0.015, z); block(x - 0.2, x + 0.2, z - 0.2, z + 0.2, lvOf(y)); }
// 背中合わせの書架（路地の壁になる）
function pairX(xc, z, gi, sd) { shelf(xc + 0.19, 0, z, Math.PI / 2, gi, sd, true); shelf(xc - 0.19, 0, z, -Math.PI / 2, gi + 2, sd + 5, true); }
function pairZ(x, zc, gi, sd) { shelf(x, 0, zc + 0.19, 0, gi, sd, true); shelf(x, 0, zc - 0.19, Math.PI, gi + 1, sd + 3, true); }
// 小部屋の四方の壁に書架を並べる。doors は {N, S, W, E} ごとの出入口の区間
function roomShelves(x0, x1, z0, z1, gi, tall, doors = {}, sides = 'NSWE', y = 0) {
  const o = 0.27, e = 0.5, d = k => (doors[k] || []).map(([a, b]) => [a - 0.1, b + 0.1]);
  if (sides.includes('N')) shelfRun('z', z0 + o, x0 + e, x1 - e, y, 0, gi, tall, d('N'), 0);
  if (sides.includes('S')) shelfRun('z', z1 - o, x0 + e, x1 - e, y, Math.PI, gi + 1, tall, d('S'), 3);
  if (sides.includes('W')) shelfRun('x', x0 + o, z0 + e, z1 - e, y, Math.PI / 2, gi + 2, tall, d('W'), 5);
  if (sides.includes('E')) shelfRun('x', x1 - o, z0 + e, z1 - e, y, -Math.PI / 2, gi + 3, tall, d('E'), 7);
}
const widen = d => d.map(([a, b]) => [a - 0.1, b + 0.1]);

function layout() {
  // ===== メインホール =====
  for (const y of [0, FH]) {
    const lv = y ? 1 : 0;
    // 西の壁ぎわ（1Fは書庫への入口3つ、2Fは橋への出口を空ける）
    // 2Fは3000冊に合わせて書架を1つおきにし、あいだに鉢植えを置く
    for (let i = 0; i < 13; i++) { if (lv ? (i === 6 || i === 7) : (i === 1 || i === 7 || i === 11)) continue; if (lv && i % 2) { plant(-9.55, y, -12.6 + i * 1.85, 0.8); continue; } shelf(-9.78, y, -12.6 + i * 1.85, Math.PI / 2, (Math.floor(i / 3) + lv * 2) % 5, i, true); }
    // 北の壁ぎわ（1Fは小部屋への入口2つを空ける）
    for (let i = 0; i < 10; i++) { if (!lv && (i === 4 || i === 8)) continue; if (lv && i % 2) { plant(-8.3 + i * 1.85, y, -13.55, 0.8); continue; } shelf(-8.3 + i * 1.85, y, -13.78, 0, (Math.floor(i / 3) + 1 + lv * 2) % 5, i + 3, true); }
    [[-10, -8.15], [-3.5, -1.65], [3, 4.85]].forEach((pair, j) => pair.forEach((z, k) => { if (lv && j === 2) return; shelf(-7.0, y, z, -Math.PI / 2, (j + k + lv) % 5, j * 2 + k, false); shelf(-6.62, y, z, Math.PI / 2, (j + k + 3 + lv) % 5, j * 2 + k + 1, false); }));
  }
  DOORS.hallW.forEach(([a, b]) => sign('路地の書庫', -9.62, 3.25, (a + b) / 2, Math.PI / 2, 1));
  DOORS.hallN.forEach(([a, b]) => sign('小部屋めぐり', (a + b) / 2, 3.25, -13.62, 0, 1));
  sign('書庫の回廊へ', -9.62, FH + 2.95, 0, Math.PI / 2, 1);
  sign('3F CDコーナー', 9.0, FH + 2.75, -3.1, Math.PI, 1, true); // 2Fの階段の上り口
  sign('2F・3F CDコーナー', 6.8, 2.75, 6.25, 0, 1);
  // 1F: 吹き抜けのラウンジ
  tree(0, -2.8);
  sofa(-2.4, 0, -2.8, Math.PI / 2, fabric); sofa(2.4, 0, -2.8, -Math.PI / 2, fabric);
  displayTable('ラウンジの平台', 0, 0, 2.4, 3.0, 1.3, [[0, 0], [1, 0], [2, 0], [3, 1], [4, 3], [0, 6], [1, 3], [2, 6]]);
  displayTable('入口近くの平台', -5, 0, 10, 2.2, 1.1, [[0, 1], [0, 3], [1, 1], [4, 0], [2, 1], [3, 0]]);
  plant(-3.5, 0, 5.5); plant(3.5, 0, 5.5); plant(3.6, 0, -5.4, 1.2); plant(-3.6, 0, -5.4, 1.2);
  sofa(9.0, 0, -11, -Math.PI / 2, fabric2, 1.6); sofa(9.0, 0, -8.2, -Math.PI / 2, fabric2, 1.6); table(7.8, 0, -9.6, 0.8, 0.8);
  plant(6.8, 0, 0.5); plant(6.8, 0, -1.8);
  // カフェカウンター
  put(scene, box(3.0, 1.05, 0.7), oakD, 8.0, 0.525, 11.0); put(scene, box(3.1, 0.05, 0.8), white, 8.0, 1.075, 11.0); block(6.5, 9.5, 10.6, 11.4, 0);
  const cafe = put(scene, signGeo, signMat('カフェ'), 8.0, 2.2, 13.9); cafe.rotation.y = Math.PI;
  // 2F
  sofa(9.0, FH, -11, -Math.PI / 2, fabric, 1.8); sofa(9.0, FH, -8, -Math.PI / 2, fabric2, 1.8); table(7.8, FH, -9.5, 0.8, 1.0);
  for (const sx of [-8.2, -6.35]) { shelf(sx, FH, 9.3, Math.PI, (sx < -7 ? 3 : 4), 2, false); shelf(sx, FH, 9.68, 0, (sx < -7 ? 0 : 1), 5, false); }
  table(1.2, FH, 10, 4.6, 1.2, 0.72);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) put(scene, box(0.42, 0.45, 0.42), fabric2, -0.6 + i * 1.2, FH + 0.225, 10 + s * 0.95);
  sofa(9.0, FH, 10.5, -Math.PI / 2, fabric, 2.0); plant(9.0, FH, 8.2); plant(4.6, FH, 6.6);

  // ===== 西の書庫: 路地のように入り組んだ書架 =====
  shelfRun('x', -10.3, -13.9, 13.9, 0, -Math.PI / 2, 0, 'mid', widen(DOORS.hallW), 2);
  // 背中合わせの書架の列 [中心x, 最初のk, 最後のk, 抜け道にするk]
  // 3000冊に合わせて路地の書架は1本だけ残し、空いた所は読書ラウンジに
  [[-13.4, 0, 13, [3, 7, 10]]].forEach(([xc, k0, k1, gaps], j) => {
    for (let k = k0; k <= k1; k++) if (!gaps.includes(k)) pairX(xc, -13 + k * 1.85, j + Math.floor(k / 4), k + j);
  });
  // 路地をふさぐ横向きの書架（行き止まりや回り道ができる）
  // 路地の名前の看板
  sign('しおり小路', -11.9, 3.3, 12.2, 0, 1.1, true); sign('読書ラウンジ', -19.0, 3.3, 12.2, 0, 1.1, true);
  // 読書ラウンジ（もと路地のあった所）
  [[-18.6, -9.5], [-18.6, -1.5], [-18.6, 6.5]].forEach(([x, z], k) => { rug(x, z, 4.6, 3.4, ['#b8603a', '#3d5a3a', '#2f4a6b'][k]); sofa(x - 1.6, 0, z, Math.PI / 2, k % 2 ? fabric2 : fabric, 2.0); sofa(x + 1.6, 0, z, -Math.PI / 2, k % 2 ? fabric : fabric2, 2.0); table(x, 0, z, 1.0, 1.4); floorLamp(x - 1.6, 0, z + 1.5); });
  [[-16.0, -12.6], [-21.3, -5.5], [-16.0, 2.5], [-21.3, 10.5], [-16.0, 10.8], [-21.3, -12.6]].forEach(([x, z]) => plant(x, 0, z, 1.1));
  plant(-18.6, 0, -5.5, 1.4); plant(-18.6, 0, 2.5, 1.4);
  // 回廊の下: 中くらいの書架と読書コーナー
  shelfRun('x', -25.75, -13.9, 2.8, 0, Math.PI / 2, 3, 'mid', [], 1);
  sofa(-25.0, 0, -6.6, Math.PI / 2, fabric, 1.8); table(-24.05, 0, -6.6, 0.6, 0.9); floorLamp(-25.0, 0, -8.1); plant(-24.6, 0, 2.3, 0.9);
  // 2階回廊: 窓と書架が交互に並ぶ
  for (let i = 0; i < 9; i++) if (i % 3 !== 1 && i < 8) shelf(-25.75, FH, -13.85 + 0.1 + 1.85 * (i + 0.5), Math.PI / 2, 2 + Math.floor(i / 3), i, true);
  sofa(-23.6, FH, -13.3, 0, fabric2, 1.6); plant(-22.6, FH, -6.2); plant(-22.6, FH, -12.4, 0.8);
  sign('書庫の2階回廊', -22.05, FH + 1.35, 2.2, Math.PI / 2, 0.9, true);

  // ===== 北の小部屋めぐり =====
  const R = {A0: [-X, -3.33, -22, -Z], A1: [-3.33, 3.33, -22, -Z], A2: [3.33, X, -22, -Z], B0: [-X, -3.33, -30, -22], B1: [-3.33, 3.33, -30, -22], B2: [3.33, X, -30, -22]};
  [['A0', 0xf3e2c8], ['A1', 0xffffff], ['A2', 0xe9dcc6], ['B0', 0xf8f0e4], ['B1', 0xf0dcc0], ['B2', 0x5d6d92]].forEach(([k, c]) => floorPlane(...R[k], 0, c));
  // 入口の小部屋: 平台
  roomShelves(...R.A1, 1, true, {S: [DOORS.hallN[0]], W: [DOORS.nA], E: [DOORS.nC]}, 'NWE');
  displayTable('小部屋めぐり入口の平台', 0, 0, -18.2, 2.4, 1.2, [[1, 1], [2, 2], [3, 2], [4, 1], [0, 4], [1, 5]]); rug(0, -18.2, 4.2, 3.0, '#b8603a');
  // 閲覧室: 長机と緑のランプ
  roomShelves(...R.A2, 2, true, {S: [DOORS.hallN[1]], W: [DOORS.nC]}, 'N');
  table(6.7, 0, -18.6, 3.6, 1.1, 0.74);
  const lampG = new THREE.MeshBasicMaterial({color: 0x6fa27a});
  for (const x of [5.6, 7.8]) { put(scene, box(0.04, 0.3, 0.04), dark, x, 0.94, -18.6); put(scene, new THREE.CylinderGeometry(0.06, 0.16, 0.12, 12), lampG, x, 1.12, -18.6); }
  for (const x of [5.4, 6.7, 8.0]) for (const s of [-1, 1]) put(scene, box(0.42, 0.45, 0.42), fabric2, x, 0.225, -18.6 + s * 0.85);
  // 読書の小部屋: ひとりがけと島の書架
  roomShelves(...R.A0, 3, true, {N: [DOORS.nE], E: [DOORS.nA]}, 'NW');
  shelf(-6.7, 0, -17.6, 0, 4, 1, false); shelf(-6.7, 0, -17.98, Math.PI, 0, 2, false);
  sofa(-8.6, 0, -20.3, Math.PI / 4, fabric, 1.0); floorLamp(-9.3, 0, -21.2);
  // 窓辺の小部屋: 窓のベンチとはしご
  roomShelves(...R.B0, 4, true, {S: [DOORS.nE], E: [DOORS.nB]}, 'W');
  sofa(-6.7, 0, -29.25, 0, fabric2, 2.2); plant(-9.2, 0, -29.2); plant(-4.2, 0, -29.2);
  const lad = new THREE.Group(); [-0.22, 0.22].forEach(dx => put(lad, box(0.05, 3.4, 0.05), oakD, dx, 1.7, 0)); for (let i = 0; i < 9; i++) put(lad, box(0.44, 0.04, 0.04), oakD, 0, 0.3 + i * 0.36, 0); lad.position.set(-8.9, 0, -25.0); lad.rotation.set(-0.18, Math.PI / 2, 0, 'YXZ'); scene.add(lad); block(-9.5, -8.7, -25.3, -24.7, 0);
  // 奥へ続く小部屋
  roomShelves(...R.B1, 0, true, {W: [DOORS.nB], E: [DOORS.nD]}, 'N');
  displayTable('奥の小部屋の平台', 0, 0, -26, 2.2, 1.1, [[2, 3], [0, 2], [4, 4], [1, 6], [3, 3], [2, 5]]); rug(0, -26, 3.6, 2.6, '#3d5a3a');
  // 星の小部屋（いちばん奥）
  const navy = M(0x34406a);
  liner(...R.B2, NW, navy, {W: [DOORS.nD]});
  roomShelves(...R.B2, 1, false, {W: [DOORS.nD]}, 'N');
  const stars = canvas(1024, 1024, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 50, w / 2, h / 2, w * 0.7); gr.addColorStop(0, '#26355e'); gr.addColorStop(1, '#0f1730'); g.fillStyle = gr; g.fillRect(0, 0, w, h); let sd = 3; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 520; i++) { const s = r() < 0.08 ? 3.2 : 1 + r() * 1.4; g.fillStyle = `rgba(255,${235 + r() * 20 | 0},${200 + r() * 55 | 0},${0.5 + r() * 0.5})`; g.beginPath(); g.arc(r() * w, r() * h, s, 0, 7); g.fill(); } g.strokeStyle = 'rgba(255,240,210,.35)'; g.lineWidth = 2; g.beginPath(); [[260, 300], [340, 250], [430, 290], [520, 230], [600, 300], [560, 380]].forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); });
  ceilPlane(3.4, X - 0.05, -29.95, -22.05, NW - 0.02, new THREE.MeshBasicMaterial({map: tex(stars)}));
  put(scene, new THREE.SphereGeometry(0.42, 24, 16), new THREE.MeshBasicMaterial({color: 0xfff1c8}), 6.9, 3.3, -26.2);
  put(scene, new THREE.CylinderGeometry(0.006, 0.006, NW - 3.72), dark, 6.9, (NW + 3.72) / 2, -26.2);
  rug(6.8, -26, 3.6, 3.6, '#e9dcc0', true);
  [[5.6, -27.2, 0xb8603a], [8.0, -27.0, 0xe8b85a], [6.0, -24.6, 0x8aa0a8], [8.1, -24.9, 0x7a2e2a]].forEach(([x, z, c]) => { const b = put(scene, new THREE.SphereGeometry(0.42, 16, 12), M(c), x, 0.24, z); b.scale.set(1, 0.6, 1); block(x - 0.38, x + 0.38, z - 0.38, z + 0.38, 0); });

  // ===== 隠し書斎（本棚の扉の奥） =====
  roomShelves(-22, -12, -21, -Z, 0, 'mid', {S: [[-19.1, -15.6]]});
  rug(-17, -17.8, 5.2, 4.0, '#7a2e2a');
  table(-14.6, 0, -19.4, 1.5, 0.8, 0.75); sofa(-14.6, 0, -17.9, Math.PI, fabric2, 1.0);
  displayTable('隠し書斎の平台', -17.6, 0, -17.6, 1.8, 0.9, [[3, 0], [2, 4], [4, 2], [0, 7]]);
  floorLamp(-13.2, 0, -15.3); floorLamp(-20.9, 0, -20.0);
  put(scene, new THREE.SphereGeometry(0.28, 20, 14), M(0x5a8aa8), -20.8, 1.1, -15.6); put(scene, new THREE.CylinderGeometry(0.03, 0.12, 0.85, 10), oakD, -20.8, 0.42, -15.6); block(-21.1, -20.5, -15.9, -15.3, 0);
  sign('店主の書斎', -17, 2.95, -14.15, Math.PI, 1);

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
  }
}

// ---- 追加機能: 検索端末・ランキング・ガチャ・NPC ----
const ALL = GN.flatMap((g, gi) => GENRES[g].map((b, bi) => mkBook(b, g, PAL[(gi * 5 + bi * 3) % PAL.length])));
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const byTitle = t => ALL.find(b => b.t === t) || ((window.KOMOREBI || {}).extraItems || []).find(b => b.t === t); // extraItems: 3FのCDなど、本以外の商品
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
    [['運命の一冊ガチャ', '1F入口の右。今日のあなたに合う一冊を引けます'], ['本の検索端末', '入口の両側と2F。店にない本もネット書店で探せます'], ['書店員に話しかける', '今日のおすすめを教えてくれます']].forEach(([a, b], i) => { label(g, a, 60, 180 + i * 130, 44, '#e8b85a', 'left', 700, '"Shippori Mincho",serif'); label(g, b, 62, 228 + i * 130, 26, '#d8cdb8', 'left', 400); });
  }
  rankT.needsUpdate = true;
}
function rankScreen(x, y, z, rot, w, hgt, hang) {
  const g = new THREE.Group();
  put(g, box(w + 0.12, hgt + 0.12, 0.08), dark, 0, 0, -0.03);
  put(g, new THREE.PlaneGeometry(w, hgt), rankM, 0, 0, 0.015);
  if (hang) [-1, 1].forEach(s => put(g, new THREE.CylinderGeometry(0.01, 0.01, hang), dark, s * w * 0.4, hgt / 2 + hang / 2, -0.03));
  else { const yl = y - (y > F3 ? F3 : y > FH ? FH : 0); put(g, box(0.1, yl - hgt / 2, 0.1), dark, 0, -yl / 2 - hgt / 4, -0.03); block(x - 0.35, x + 0.35, z - 0.35, z + 0.35, lvOf(y - 1.5)); }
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
  r.innerHTML = hits.slice(0, 20).map(b => bookRow(b, `・1F ${esc(b.genre)}の棚`).replace('<span class="acts">', `<span class="acts"><button class="sbtn" data-go="${esc(b.genre)}">棚へ行く</button>`.repeat(spots[b.genre] ? 1 : 0))).join('') + amz;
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
  kiosk(2.3, 0, 8.4, 0); kiosk(-2.0, FH, 7.4, 0);
  rankScreen(1.8, 3.4, -6.12, 0, 2.6, 1.46, 0.07);
  rankScreen(9.35, FH + 1.6, -6.3, -Math.PI / 2, 1.3, 0.73, 0);
  rankScreen(-2.3, 1.75, 8.6, 0, 1.3, 0.73, 0);
  gachaMachine(4.6, 0, 12.6, Math.PI);
  drawRank();
  person({name: '書店員', staff: true, recommend: true, shirt: 0xf2ece0, pants: 0x3a3430, hair: 0x2a1e16, x: -8.3, y: 0, z: 0, path: [[-8.3, 0], [-8.3, -6], [-5.4, -6], [-5.4, 0]], speed: 0.6});
  person({name: '書店員', staff: true, recommend: true, shirt: 0xdfe6ea, pants: 0x2f3a44, hair: 0x4a3020, x: -8.3, y: FH, z: -9, path: [[-8.3, -9], [-8.3, 4], [-5.0, 4], [-5.0, -9]], speed: 0.55});
  person({name: 'カフェスタッフ', staff: true, shirt: 0xf6f2ea, pants: 0x2a2a2a, hair: 0x1e1612, x: 8.0, y: 0, z: 11.9, ry: Math.PI, lines: ['いらっしゃいませ。本を選んだら、ひと休みしていってくださいね。', '今日のおすすめはほうじ茶ラテです。本は持ち込みOKですよ。']});
  person({name: '買い物客', shirt: 0x8aa0a8, pants: 0x3a3a46, hair: 0x2a1e16, bag: true, x: -8.4, y: 0, z: -11, path: [[-8.4, -11], [-8.4, 8], [-5.2, 8], [-5.2, -12.3], [3.0, -12.3], [3.0, 6.8], [-2, 7.2]], lines: ['昔読んだ本に、また会える気がしてね。', '入口の検索端末、店にない本も探せるらしいよ。', '入口のガチャ、もう回しました？']});
  person({name: '買い物客', shirt: 0xb8603a, pants: 0x2f3a44, hair: 0x5a3a22, x: -5, y: FH, z: 7.3, path: [[-8.4, -11.5], [-8.4, 7.3], [-5, 7.3], [-5, -7], [4.8, -7], [4.8, -12.5], [-8.4, -12.5]], speed: 0.7, lines: ['春と修羅、装丁がすごく好きなんです。', '2階の窓際のソファ、穴場ですよ。', 'ランキングの1位、やっぱり気になりますね。']});
  person({name: '買い物客', shirt: 0xe9dcc0, pants: 0x5a4a3a, hair: 0x1e1612, bag: true, x: -3, y: 0, z: 10, path: [[-3, 11.8], [3, 12.3], [5, 7.6], [-1, 7.6]], speed: 0.7, lines: ['子どもに読ませるなら、童話の棚がいいですよ。', 'このお店、窓からの光が気持ちいいですね。', '吹き抜けの木、本物みたいでしょう？']});
  person({name: '買い物客', shirt: 0x3d5a3a, pants: 0x2a2a2a, hair: 0x2a1e16, x: 1.2, y: 0, z: -4.6, ry: -0.6, lines: ['（読書に夢中のようだ）', 'この椅子、座り心地がいいんです。']});
  explore();
}

// ---- 探検: 隠し要素と「発見」 ----
const FINDS = [
  {id: 'gallery', name: '書庫の2階回廊', hint: '西の書庫の奥の階段か、ホール2階の橋から', text: '路地の書庫を上から見渡せる回廊です。窓の光で読むのにぴったり。'},
  {id: 'secret', name: '隠し書斎', hint: '書庫の「ねこ町通り」の突き当たり。一冊だけ飛び出した本', text: '本棚が扉になっていて、奥に店主の書斎がありました。'},
  {id: 'lost', name: '迷子の本', hint: '回廊の下の読書コーナーから、書架のすき間へ', text: '行き止まりで光っていた一冊。今日はこの本があなたを待っていました。'},
  {id: 'stars', name: '星の小部屋', hint: '北の小部屋を、扉をくぐっていちばん奥まで', text: '天井いっぱいの星。夜みたいに静かな部屋です。'},
];
let found = []; try { found = (JSON.parse(localStorage.getItem('komorebi-found')) || []).filter(id => FINDS.some(f => f.id === id)); } catch (e) {}
const findBtn = document.createElement('button'); findBtn.className = 'hbtn';
const syncFind = () => { findBtn.textContent = `発見 ${found.length}/${FINDS.length}`; };
let noteTimer = 0;
function note(title, text, btns = []) {
  closeTalk(); $('tname').textContent = title; $('ttext').textContent = text; const row = $('trow'); row.innerHTML = '';
  [...btns, ['とじる', () => $('talk').classList.remove('open')]].forEach(([t, fn], i) => { const b = document.createElement('button'); b.className = 'sbtn' + (i === 0 && btns.length ? ' dark' : ''); b.textContent = t; b.addEventListener('click', fn); row.appendChild(b); });
  $('talk').classList.add('open'); clearTimeout(noteTimer); noteTimer = setTimeout(() => $('talk').classList.remove('open'), 9000);
}
function discover(id, btns) {
  if (found.includes(id)) return;
  found.push(id); try { localStorage.setItem('komorebi-found', JSON.stringify(found)); } catch (e) {} syncFind();
  const f = FINDS.find(f => f.id === id);
  note(`発見！ ${found.length}/${FINDS.length}`, `「${f.name}」${f.text}${found.length === FINDS.length ? ' これで店内の仕掛けはぜんぶです。' : ''}`, btns);
}
// 店内案内図（見つけた場所だけ描かれる）
function mapCanvas() {
  const S = 20, ox = x => 40 + (x + 26) * S, oy = z => 90 + (z + 30) * S;
  return canvas(800, 1010, (g, w, h) => {
    g.fillStyle = '#fbf7f0'; g.fillRect(0, 0, w, h);
    label(g, '店内案内図', 40, 48, 40, '#2b2118', 'left', 700, '"Shippori Mincho",serif'); label(g, `発見 ${found.length}/${FINDS.length}`, w - 40, 52, 26, '#9a3a2a', 'right');
    const area = (x0, x1, z0, z1, fill, t, sub) => { g.fillStyle = fill; g.fillRect(ox(x0), oy(z0), (x1 - x0) * S, (z1 - z0) * S); g.strokeStyle = '#b89a74'; g.lineWidth = 3; g.strokeRect(ox(x0), oy(z0), (x1 - x0) * S, (z1 - z0) * S); if (t) label(g, t, ox((x0 + x1) / 2), oy((z0 + z1) / 2) - (sub ? 14 : 0), 26, '#2b2118', 'center', 700); if (sub) label(g, sub, ox((x0 + x1) / 2), oy((z0 + z1) / 2) + 20, 18, '#6e5c48', 'center', 400); };
    area(-X, X, -Z, Z, '#f3e3c8', '', ''); area(-4, 4, -6, 6, '#e6efe0', 'メインホール', '吹き抜け・大木'); label(g, 'カフェ', ox(8), oy(12.3), 20, '#6e5c48', 'center', 700); label(g, '階段', ox(6.8), oy(1.5), 18, '#6e5c48', 'center', 400);
    area(-26, -X, -Z, Z, '#ecdcc0', '', ''); g.fillStyle = 'rgba(150,110,70,.35)'; for (const xc of [-12.9, -15.9, -18.9, -21.6]) g.fillRect(ox(xc) - 4, oy(-13), 8, (xc < -21 ? 17 : 26) * S);
    g.fillStyle = 'rgba(251,247,240,.85)'; g.fillRect(ox(-24.5), oy(-1.2) - 26, 270, 76); label(g, '路地の書庫', ox(-18), oy(-1.2), 26, '#2b2118', 'center', 700); label(g, '書架の路地・2階に回廊', ox(-18), oy(-1.2) + 32, 18, '#6e5c48', 'center', 400);
    [['A0', '読書の部屋'], ['A1', '入口の部屋'], ['A2', '閲覧室'], ['B0', '窓辺の部屋'], ['B1', '奥の部屋'], ['B2', found.includes('stars') ? '星の小部屋' : '？']].forEach(([k, t], i) => { const x0 = -X + (i % 3) * 6.67, z0 = i < 3 ? -22 : -30; area(x0, x0 + 6.67, z0, z0 + 8, k === 'B2' && found.includes('stars') ? '#cfd6ea' : '#f6eddc', t, ''); });
    label(g, '小部屋めぐり', ox(0), oy(-30) - 18, 22, '#6e5c48', 'center', 700);
    if (found.includes('secret')) area(-22, -12, -21, -Z, '#d9e3d0', '隠し書斎', '');
    g.fillStyle = '#9a3a2a'; g.beginPath(); g.arc(ox(0), oy(12.6), 10, 0, 7); g.fill(); label(g, 'いまここ（入口）', ox(0) + 18, oy(12.6) + 1, 18, '#9a3a2a', 'left', 700);
  });
}
function openFinds() {
  openModal(`<h3>店内の発見</h3><p class="lead">広い店内のどこかに、ちょっとした仕掛けがあります。</p><img src="${mapCanvas().toDataURL()}" alt="店内案内図" style="width:100%;border-radius:10px;border:1px solid var(--line)"><ul class="res">${FINDS.map(f => found.includes(f.id) ? `<li><span class="tt"><b>${esc(f.name)}</b><span>${esc(f.text)}</span></span></li>` : `<li><span class="tt"><b>？？？</b><span>ヒント: ${esc(f.hint)}</span></span></li>`).join('')}</ul>`);
}
function guideBoard(x, z, rot) {
  const g = new THREE.Group(), c = mapCanvas(), t = tex(c);
  put(g, box(1.02, 1.3, 0.05), oakD, 0, 1.15, -0.03); put(g, new THREE.PlaneGeometry(0.96, 1.21), new THREE.MeshBasicMaterial({map: t}), 0, 1.15, 0.0); put(g, box(0.08, 0.6, 0.08), oakD, 0, 0.3, -0.03); put(g, box(0.5, 0.04, 0.4), oakD, 0, 0.02, -0.03);
  g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g); prop(g, openFinds); block(x - 0.35, x + 0.35, z - 0.3, z + 0.3, 0);
  return () => { const n = mapCanvas(); c.getContext('2d').drawImage(n, 0, 0); t.needsUpdate = true; };
}
let door = null, refreshBoard = () => {};
function secretDoor() {
  const [a, b] = DOORS.secret, piv = new THREE.Group(); piv.position.set(a + 0.05, 0, -Z); scene.add(piv);
  const g = shelf((a + b) / 2, 0, -Z + 0.24, 0, 2, 9, 'mid'); blocks.pop(); // 通れないようにするのは secretBlk
  piv.attach(g);
  put(g, box(0.05, 0.34, 0.3), M(0x9a3a2a), 0.42, 0.36 + 2 * 0.42 + 0.2, 0.2); // 一冊だけ飛び出した本
  door = {piv, t: 0, open: false};
  prop(g, () => {
    if (door.open) return; door.open = true;
    const i = blocks.indexOf(secretBlk); if (i >= 0) blocks.splice(i, 1);
    block(a, a + 0.48, -Z - 1.9, -Z, 0); // 開いた扉
    g.traverse(m => { if (m.isMesh) { delete m.userData.action; const k = props.indexOf(m); if (k >= 0) props.splice(k, 1); } });
    discover('secret');
  });
}
function lectern(x, z, rot) {
  const g = new THREE.Group(), glow = new THREE.MeshBasicMaterial({color: 0xfff4d6});
  put(g, box(0.36, 0.95, 0.3), oakD, 0, 0.475, 0);
  const top = put(g, box(0.62, 0.04, 0.46), oak, 0, 1.0, 0.02); top.rotation.x = 0.35;
  [-1, 1].forEach(s => { const p = put(g, new THREE.PlaneGeometry(0.25, 0.34), glow, s * 0.135, 1.03, 0.03); p.rotation.x = 0.35 - Math.PI / 2; p.rotation.order = 'XYZ'; });
  const halo = put(g, new THREE.SphereGeometry(0.34, 16, 12), new THREE.MeshBasicMaterial({color: 0xffe9b0, transparent: true, opacity: 0.22, depthWrite: false}), 0, 1.12, 0.02);
  g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g); block(x - 0.35, x + 0.35, z - 0.3, z + 0.3, 0);
  prop(g, () => { const bk = ALL[Math.floor(Math.random() * ALL.length)]; openPanel(bk); discover('lost'); });
  return halo;
}
let halo = null;
function explore() {
  document.querySelector('.hud-r').prepend(findBtn); findBtn.addEventListener('click', openFinds); syncFind();
  secretDoor();
  halo = lectern(-20.25, -13.45, 0);
  refreshBoard = guideBoard(-3.6, 11.0, 0.6);
  person({name: '古書店主', staff: true, shirt: 0x7a5a3a, pants: 0x3a3430, hair: 0x9a9a9a, x: -11.5, y: 0, z: -12, path: [[-11.5, -12.8], [-11.5, 12.6]], speed: 0.5, lines: ['路地は少し入り組んでいます。迷ったら2階の橋から見下ろすと、全体が見えますよ。', '「ねこ町通り」の突き当たりの本棚、一冊だけ飛び出している本があるんです。…押してみました？', '回廊の下の読書コーナー、書架のすき間の奥で本が光っているのを見た、という人がいましてね。']});
  person({name: '買い物客', shirt: 0xc9b48a, pants: 0x2f3a44, hair: 0x2a1e16, x: -23.8, y: FH, z: -10, path: [[-23.8, -12.2], [-23.8, 2.2]], speed: 0.5, lines: ['ここから見下ろすと、路地が迷路みたいでしょう。', '窓の光で読むのが好きで、いつもこの回廊に来るんです。']});
  person({name: '買い物客', shirt: 0x2f4a6b, pants: 0x5a4a3a, hair: 0x5a3a22, x: -15.8, y: FH, z: 0.62, ry: 0, lines: ['橋の上からだと、書庫の路地がよく見えますよ。', '下の看板、路地ごとに名前がついているんですって。']});
  person({name: '書店員', staff: true, recommend: true, shirt: 0xe9dcc0, pants: 0x3a3430, hair: 0x1e1612, x: 1.6, y: 0, z: -15.6, ry: Math.PI});
  person({name: '買い物客', shirt: 0x8aa0a8, pants: 0x2a2a2a, hair: 0x2a1e16, x: -1.2, y: 0, z: -27.9, ry: 0.5, lines: ['この先の部屋、天井が星空なんですよ。', '小部屋をめぐっていると、迷路みたいで楽しいですね。']});
}
function updateExplore(dt, now) {
  const p = cam.position;
  if (gy > 2.2 && p.x < -22.3) discover('gallery');
  if (gy < 1 && p.x > 3.8 && p.z < -22.4) discover('stars');
  if (door && door.open && door.t < 1) { door.t = Math.min(1, door.t + dt / 1.4); door.piv.rotation.y = (1 - Math.cos(door.t * Math.PI)) / 2 * Math.PI / 2; }
  if (halo) halo.material.opacity = 0.16 + Math.sin(now / 500) * 0.08;
  if (found.length !== refreshBoard.n) { refreshBoard.n = found.length; refreshBoard(); }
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
  cv.setPointerCapture(e.pointerId);
  const p = {id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now()};
  if (e.pointerType === 'touch') { tpos.set(e.pointerId, p); if (startPinch(p)) return; }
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
const COARSE = matchMedia('(pointer:coarse)').matches;
if (COARSE) tip.style.font = '700 18px/1.4 "Zen Kaku Gothic New",sans-serif';
if (COARSE) document.getElementById('hint').textContent = '左側をなぞって歩く ・ 右側をなぞって見回す ・ 本や人、端末をタップ';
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
function go(lv) { setZoom(1, null, null, true); if (lv === 2) { cam.position.set(9.0, F3 + 1.6, 8.6); gy = F3; yaw = Math.PI * 0.3; pitch = -0.05; } else if (lv) { cam.position.set(6.8, FH + 1.6, -4.5); gy = FH; yaw = Math.PI * 0.75; pitch = -0.15; } else { cam.position.set(0, 1.6, 12.3); gy = 0; yaw = 0; pitch = 0.08; } }
$('f1').addEventListener('click', () => go(0)); $('f2').addEventListener('click', () => go(1)); if ($('f3')) $('f3').addEventListener('click', () => go(2));

function hit(x, z, lv) { const r = 0.3, fy = lv * FH; return blocks.some(b => b[4] === lv && x > b[0] - r && x < b[1] + r && z > b[2] - r && z < b[3] + r) || npcs.some(n => Math.abs(n.g.position.y - fy) < 1 && Math.hypot(n.g.position.x - x, n.g.position.z - z) < 0.5); }
function tryMove(nx, nz) { const g = groundAt(nx, nz, gy); if (g === null || Math.abs(g - gy) > 0.6 || hit(nx, nz, lvOf(gy))) return false; cam.position.x = nx; cam.position.z = nz; gy = g; return true; }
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

let last = performance.now(), lvShown = 0;
function loop(now) {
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
  const lv = lvOf(gy); if (lv !== lvShown) { lvShown = lv; ['f1', 'f2', 'f3'].forEach((id, i) => $(id) && $(id).classList.toggle('on', lv === i)); }
  stepZoom(dt);
  updateNPC(dt, now); updateExplore(dt, now);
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
const API = EXT.api = {openAttr, THREE, renderer, scene, cam, blocks, ALL, RANKING, GN, spots, feats, props, rows, FH, F3, H3, put, box, canvas, tex, M, oak, oakD, white, dark, fabric, fabric2, block, prop, sign, sofa, table, plant, rug, pendant, person, vText, label, mergeGeos, coverCanvas, openPanel, openModal, closeModal, goShelf, esc, DISC, amazonUrl, kindleSearch, musicSearch, $, hiraoki: HIRAOKI, hiraokiDraft: !!HIRA_DRAFT};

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
