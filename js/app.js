{
const CFG = window.SHOP_CONFIG || {};
const ASSOC_TAG = (CFG.associateTag || '').trim();
const DISC = CFG.disclosure || 'Amazonのアソシエイトとして、当サイトは適格販売により収入を得ています。';
const GENRES = {};
const SRC = window.SHOP_SOURCE || {}, RAKUTEN = SRC.name === 'rakuten';
for (const [g, list] of Object.entries(window.SHOP_BOOKS || {})) GENRES[g] = list.map(b => [b.title, b.author, b.desc || '', (b.asin || '').trim(), {url: b.url || '', img: b.image || '', col: b.color || ''}]);
const GN = Object.keys(GENRES);
const PAL = ['#f2ece0','#1f2f4a','#c9b48a','#7a2e2a','#e8e2d4','#3d5a3a','#d8cdb8','#2f4a6b','#b8603a','#f4f0e6','#5a4a3a','#8aa0a8','#e9dcc0','#2a2a2a'];
const kindleSearch = q => 'https://www.amazon.co.jp/s?k=' + encodeURIComponent(q) + '&i=digital-text' + (ASSOC_TAG ? '&tag=' + encodeURIComponent(ASSOC_TAG) : '');
const rakutenAff = url => SRC.affiliateId ? 'https://hb.afl.rakuten.co.jp/hgc/' + encodeURIComponent(SRC.affiliateId) + '/?pc=' + encodeURIComponent(url) + '&m=' + encodeURIComponent(url) : url;
const rakutenSearch = q => rakutenAff('https://books.rakuten.co.jp/search?sitem=' + encodeURIComponent(q));
const amazonUrl = b => b.asin ? 'https://www.amazon.co.jp/dp/' + encodeURIComponent(b.asin) + (ASSOC_TAG ? '?tag=' + encodeURIComponent(ASSOC_TAG) : '') : kindleSearch(b.t + ' ' + b.a);
// 売っている場所: 楽天のデータから来た本は楽天ブックスへ（楽天の規約）、それ以外はAmazonへ
const buyUrl = b => b.url || amazonUrl(b);
const buyLabel = b => b.url ? '楽天ブックスで見る' : 'AmazonでKindle版を見る';
const mkBook = (b, g, col) => ({t: b[0], a: b[1], d: b[2], asin: b[3], url: b[4].url, img: b[4].img, col: b[4].col || col, genre: g});
const FH = 4.5, CEIL = 9, X = 10, Z = 14;

const cv = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({canvas: cv, antialias: true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
const ANI = renderer.capabilities.getMaxAnisotropy();
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf1ebe1);
scene.fog = new THREE.Fog(0xf1ebe1, 22, 50);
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
const blocks = [], occluders = [];
const block = (x0, x1, z0, z1, lv) => blocks.push([x0, x1, z0, z1, lv]);
const planks = canvas(512, 512, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(${30 + (i * 3) % 6},${42 + (i * 7) % 10}%,${64 + (i * 13) % 7}%)`; g.fillRect(0, i * 64, w, 64); g.fillStyle = 'rgba(90,60,30,.18)'; g.fillRect(0, i * 64, w, 2); g.fillRect(((i * 197) % 400) + 50, i * 64, 2, 64); } });
function floorPlane(x0, x1, z0, z1, y) { const w = x1 - x0, d = z1 - z0; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({map: tex(planks, w / 4, d / 4)})); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); scene.add(m); return m; }
const SLABS = [[-X, X, -Z, -6], [-X, X, 6, Z], [-X, -4, -6, 6], [4, 5.6, -6, 6], [8, X, -6, 6], [5.6, 8, -6, -3]];
const inRect = (x, z, r) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3];
const on2F = (x, z) => SLABS.some(r => inRect(x, z, r));
const inStair = (x, z) => x > 5.6 && x < 8 && z > -3 && z < 6;
const stairH = z => Math.max(0, Math.min(FH, FH * (6 - z) / 9));
function groundAt(x, z, y) { if (x < -9.5 || x > 9.5 || z < -13.5 || z > 13.5) return null; if (inStair(x, z)) return stairH(z); if (y > 2.2) return on2F(x, z) ? FH : null; return 0; }

function building() {
  floorPlane(-X, X, -Z, Z, 0);
  SLABS.forEach(r => { floorPlane(r[0], r[1], r[2], r[3], FH); const w = r[1] - r[0], d = r[3] - r[2]; const s = put(scene, new THREE.BoxGeometry(w, 0.28, d), slabM, (r[0] + r[1]) / 2, FH - 0.15, (r[2] + r[3]) / 2); occluders.push(s); });
  const win = canvas(512, 576, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#bcdcec'); gr.addColorStop(.7, '#e6f0ee'); gr.addColorStop(1, '#f4efe2'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(110,150,90,.55)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(i * 64 + 20, h - 40 + (i % 3) * 10, 60 + (i % 4) * 14, 0, 7); g.fill(); } g.fillStyle = '#9c7a56'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10); g.fillRect(0, 0, 10, h); g.fillRect(w / 2 - 5, 0, 10, h); });
  const wallM = M(0xf3ede3);
  const wall = (w, h, x, y, z, ry, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); occluders.push(m); };
  wall(2 * Z, CEIL, -X, CEIL / 2, 0, Math.PI / 2, wallM);
  wall(2 * X, CEIL, 0, CEIL / 2, -Z, 0, wallM);
  wall(2 * Z, CEIL, X, CEIL / 2, 0, -Math.PI / 2, new THREE.MeshBasicMaterial({map: tex(win, 7, 2)}));
  wall(2 * X, CEIL, 0, CEIL / 2, Z, Math.PI, new THREE.MeshBasicMaterial({map: tex(win, 5, 2)}));
  const slats = canvas(256, 256, (g, w, h) => { g.fillStyle = '#e9dcc6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(32,40%,${70 + (i % 3) * 3}%)`; g.fillRect(i * 32 + 4, 0, 22, h); } });
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(2 * X, 2 * Z), new THREE.MeshLambertMaterial({map: tex(slats, 10, 1)})); ceil.rotation.x = Math.PI / 2; ceil.position.y = CEIL; scene.add(ceil);
  // ダウンライト（1F天井）
  const dl = new THREE.MeshBasicMaterial({color: 0xfff6e2}), dg = new THREE.CircleGeometry(0.12, 16);
  for (let x = -8; x <= 8; x += 4) for (let z = -12; z <= 12; z += 4) if (on2F(x, z) && !inStair(x, z)) { const d = new THREE.Mesh(dg, dl); d.rotation.x = Math.PI / 2; d.position.set(x, FH - 0.3, z); scene.add(d); }
  // 照明
  scene.add(new THREE.HemisphereLight(0xfff8ee, 0xc8ab88, 0.95));
  const sun = new THREE.DirectionalLight(0xfff0d8, 0.45); sun.position.set(10, 12, 6); scene.add(sun);
  [[0, 6.6, 0], [-6, 3, -6], [-6, 7.5, 9]].forEach(p => { const L = new THREE.PointLight(0xffe2b8, 0.5, 16, 1.5); L.position.set(...p); scene.add(L); });
  // 吹き抜けのペンダント
  const globe = new THREE.MeshBasicMaterial({color: 0xfff3dc}), gg = new THREE.SphereGeometry(0.26, 18, 12);
  [[-2, 6.8, -3], [2, 7.3, -2], [-1.5, 7.6, 2.5], [2.2, 6.9, 3.4], [0, 6.4, 0]].forEach(([x, y, z]) => { put(scene, gg, globe, x, y, z); put(scene, new THREE.CylinderGeometry(0.008, 0.008, CEIL - y), dark, x, (CEIL + y) / 2, z); });
  // 吹き抜けの手すり（2F）
  const rail = (x0, x1, z0, z1) => { const w = Math.max(0.04, x1 - x0), d = Math.max(0.04, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; put(scene, new THREE.BoxGeometry(w, 1.0, d), glass, cx, FH + 0.5, cz); put(scene, new THREE.BoxGeometry(w + 0.04, 0.06, d + 0.04), oakD, cx, FH + 1.02, cz); };
  rail(-4, 4, -6, -6); rail(-4, 4, 6, 6); rail(-4, -4, -6, 6); rail(4, 4, -6, 6);
  rail(5.6, 5.6, -3, 6); rail(8, 8, -3, 6); rail(5.6, 8, 6, 6);
  // 階段
  for (let i = 0; i < 18; i++) put(scene, box(2.4, 0.06, 0.5), oak, 6.8, (i + 1) * 0.25 - 0.03, 6 - (i + 0.5) * 0.5);
  const L = Math.hypot(9, FH), ang = Math.atan2(FH, 9);
  [5.62, 7.98].forEach(x => { const s = put(scene, new THREE.BoxGeometry(0.06, 0.32, L), oakD, x, FH / 2 - 0.1, 1.5); s.rotation.x = ang; const g = put(scene, new THREE.BoxGeometry(0.02, 0.9, L), glass, x, FH / 2 + 0.5, 1.5); g.rotation.x = ang; const r = put(scene, new THREE.BoxGeometry(0.06, 0.06, L), oakD, x, FH / 2 + 0.97, 1.5); r.rotation.x = ang; });
}

// ---- 本棚 ----
const CW = 1536, CH = 360, PW = 1.7, PH = 0.4, PXM = CW / PW;
const rowCache = {};
function rowTex(gi, v) {
  const k = gi + '-' + v; if (rowCache[k]) return rowCache[k];
  const list = GENRES[GN[gi]], segs = [];
  seed = 1000 + gi * 97 + v * 13;
  const c = canvas(CW, CH, g => {
    let x = 6;
    while (true) {
      const th = (0.03 + rnd() * 0.03) * PXM, h = (0.25 + rnd() * 0.13) * PXM;
      if (x + th > CW - 6) break;
      const b = list[Math.floor(rnd() * list.length)], col = b[4].col || PAL[Math.floor(rnd() * PAL.length)], top = CH - h;
      const light = isLight(col);
      g.fillStyle = col; g.fillRect(x, top, th, h);
      const gr = g.createLinearGradient(x, 0, x + th, 0); gr.addColorStop(0, 'rgba(0,0,0,.18)'); gr.addColorStop(.45, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(0,0,0,.22)'); g.fillStyle = gr; g.fillRect(x, top, th, h);
      const fg = light ? '#2b2118' : '#f6eedc', acc = light ? '#9a3a2a' : '#d8b46a';
      g.fillStyle = acc; g.fillRect(x, top + 12, th, 2); g.fillRect(x, CH - 16, th, 2);
      g.fillStyle = fg; vText(g, b[0], x + th / 2, top + 22, Math.min(th * 0.66, 30), h - 120);
      g.fillStyle = acc; vText(g, b[1], x + th / 2, CH - 90, Math.min(th * 0.42, 15), 70);
      segs.push({x0: x, x1: x + th, h, bk: mkBook(b, GN[gi], col)});
      x += th + 1.5;
      if (rnd() < 0.05) x += 30 + rnd() * 60;
    }
  });
  const m = new THREE.MeshLambertMaterial({map: tex(c), alphaTest: 0.5});
  return rowCache[k] = {m, segs};
}
const signCache = {};
function signMat(text) { return signCache[text] || (signCache[text] = new THREE.MeshLambertMaterial({map: tex(canvas(512, 80, (g, w, h) => { g.fillStyle = '#f7f1e6'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b2118'; g.font = '700 46px "Shippori Mincho",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2); }))})); }
const spots = {}, rows = [], rowGeo = new THREE.PlaneGeometry(PW, PH), signGeo = new THREE.PlaneGeometry(1.1, 0.17);
function shelf(x, y, z, rot, gi, sd, tall) {
  const W = 1.8, D = 0.4, H = tall ? 4.0 : 1.35, n = tall ? 8 : 3, base = 0.1, top = tall ? 3.75 : 1.32, rh = (top - base) / n, g = new THREE.Group();
  put(g, box(W, H, 0.03), oakD, 0, H / 2, -D / 2 + 0.015);
  [-1, 1].forEach(s => put(g, box(0.05, H, D), oak, s * (W / 2 - 0.025), H / 2, 0));
  for (let i = 0; i <= n; i++) put(g, box(W, 0.035, D), oak, 0, base + i * rh, 0);
  put(g, box(W, base, D), oakD, 0, base / 2, 0);
  if (tall) { put(g, box(W, 0.25, D), oak, 0, H - 0.125, 0); put(g, signGeo, signMat(GN[gi]), 0, H - 0.125, D / 2 + 0.003); }
  else { const s = put(g, signGeo, signMat(GN[gi]), 0, H + 0.1, D / 2 - 0.06); s.scale.set(0.8, 0.8, 1); }
  for (let i = 0; i < n; i++) {
    const rt = rowTex(gi, (sd + i) % 4), y0 = base + i * rh + 0.0175;
    const r = put(g, rowGeo, rt.m, 0, y0 + PH / 2, D / 2 - 0.03); r.userData.segs = rt.segs; rows.push(r);
    put(g, box(PW, 0.24, 0.26), pageM, 0, y0 + 0.12, D / 2 - 0.17);
  }
  g.position.set(x, y, z); g.rotation.y = rot; scene.add(g);
  const side = Math.abs(Math.sin(rot)) > 0.5, hx = side ? D / 2 : W / 2, hz = side ? W / 2 : D / 2;
  block(x - hx, x + hx, z - hz, z + hz, y > 2 ? 1 : 0);
  if (tall && y === 0 && !spots[GN[gi]]) spots[GN[gi]] = {x, y, z, rot};
}

// ---- 家具 ----
function sofa(x, y, z, rot, mat, w = 2.0) { const g = new THREE.Group(); put(g, box(w, 0.42, 0.9), mat, 0, 0.21, 0); put(g, box(w, 0.5, 0.2), mat, 0, 0.62, -0.35); [-1, 1].forEach(s => put(g, box(0.18, 0.62, 0.9), mat, s * (w / 2 - 0.09), 0.31, 0)); g.position.set(x, y, z); g.rotation.y = rot; scene.add(g); const side = Math.abs(Math.sin(rot)) > 0.5, hx = side ? 0.45 : w / 2, hz = side ? w / 2 : 0.45; block(x - hx, x + hx, z - hz, z + hz, y > 2 ? 1 : 0); }
function table(x, y, z, w, d, h = 0.45) { put(scene, box(w, 0.05, d), oak, x, y + h, z); put(scene, box(w * 0.7, h, d * 0.6), oakD, x, y + h / 2, z); block(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y > 2 ? 1 : 0); }
function plant(x, y, z, s = 1) { put(scene, new THREE.CylinderGeometry(0.25 * s, 0.2 * s, 0.5 * s, 16), pot, x, y + 0.25 * s, z); [[0, 1.0, 0, .45], [.2, 1.35, .1, .35], [-.18, 1.3, -.12, .32]].forEach(([dx, dy, dz, r], i) => put(scene, new THREE.SphereGeometry(r * s, 12, 10), i ? leaf2 : leaf, x + dx * s, y + dy * s, z + dz * s)); block(x - .3 * s, x + .3 * s, z - .3 * s, z + .3 * s, y > 2 ? 1 : 0); }
const feats = [];
function isLight(col) { const n = parseInt(col.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150; }
// 本物の表紙を3Dの平積みに貼る。自サイトの /api/cover 経由で読む（Vercel上でだけ動く。読めなければ生成した表紙のまま）
const texLoader = new THREE.TextureLoader();
function loadCover(b, mat) {
  if (!b.img || location.protocol === 'file:') return;
  texLoader.load('/api/cover?u=' + encodeURIComponent(b.img), t => { t.anisotropy = ANI; mat.map = t; mat.needsUpdate = true; }, undefined, () => {});
}
const coverSrc = b => b.img || coverCanvas(b, b.col).toDataURL();
const coverAlt = b => b.t + (b.img ? 'の表紙' : 'の表紙（イメージ）');
function coverCanvas(b, col) { const light = isLight(col); return canvas(300, 420, g => { g.fillStyle = col; g.fillRect(0, 0, 300, 420); g.strokeStyle = light ? '#9a3a2a' : '#d8b46a'; g.lineWidth = 3; g.strokeRect(16, 16, 268, 388); g.fillStyle = light ? '#2b2118' : '#f6eedc'; vText(g, b.t, 190, 50, 46, 300); g.fillStyle = light ? '#9a3a2a' : '#d8b46a'; vText(g, b.a, 90, 200, 24, 180); }); }
function displayTable(x, y, z, w, d, picks) {
  table(x, y, z, w, d, 0.75);
  picks.forEach(([gi, bi], i) => { gi %= GN.length; const L = GENRES[GN[gi]]; bi %= L.length; const b = L[bi], bk = mkBook(b, GN[gi], PAL[(gi * 5 + bi * 3) % PAL.length]), col = bk.col;
    const per = Math.ceil(picks.length / 2), cx = x - w / 2 + (w / per) * (i % per + 0.5), cz = z + (i < per ? -d / 4 : d / 4);
    const cm = new THREE.MeshLambertMaterial({map: tex(coverCanvas(bk, col))}), m = put(scene, box(0.3, 0.04, 0.42), [pageM, pageM, cm, pageM, pageM, pageM], cx, y + 0.8, cz);
    loadCover(bk, cm);
    m.rotation.y = (rnd() - 0.5) * 0.3; m.userData = {bk, flat: true, y0: y + 0.8}; feats.push(m); });
}
function tree(x, z) { put(scene, new THREE.CylinderGeometry(0.18, 0.3, 6.5, 12), M(0x8a6a4a), x, 3.25, z); put(scene, new THREE.CylinderGeometry(0.9, 0.8, 0.5, 24), oakD, x, 0.25, z); [[0, 6.6, 0, 1.6], [1, 5.9, .4, 1.2], [-1, 6.0, -.3, 1.25], [.2, 7.4, -.6, 1.1], [-.3, 5.4, .9, 1.0]].forEach(([dx, dy, dz, r], i) => put(scene, new THREE.SphereGeometry(r, 16, 12), i % 2 ? leaf2 : leaf, x + dx, dy, z + dz)); block(x - .9, x + .9, z - .9, z + .9, 0); }

function layout() {
  for (const y of [0, FH]) {
    const lv = y ? 1 : 0;
    for (let i = 0; i < 13; i++) shelf(-9.78, y, -12.6 + i * 1.85, Math.PI / 2, (Math.floor(i / 3) + lv * 2) % 5, i, true);
    for (let i = 0; i < 10; i++) shelf(-8.3 + i * 1.85, y, -13.78, 0, (Math.floor(i / 3) + 1 + lv * 2) % 5, i + 3, true);
    [[-10, -8.15], [-3.5, -1.65], [3, 4.85]].forEach((pair, j) => pair.forEach((z, k) => { if (lv && j === 2) return; shelf(-7.0, y, z, -Math.PI / 2, (j + k + lv) % 5, j * 2 + k, false); shelf(-6.62, y, z, Math.PI / 2, (j + k + 3 + lv) % 5, j * 2 + k + 1, false); }));
  }
  // 1F: 吹き抜けのラウンジ
  tree(0, -2.8);
  sofa(-2.4, 0, -2.8, Math.PI / 2, fabric); sofa(2.4, 0, -2.8, -Math.PI / 2, fabric);
  displayTable(0, 0, 2.4, 3.0, 1.3, [[0, 0], [1, 0], [2, 0], [3, 1], [4, 3], [0, 6], [1, 3], [2, 6]]);
  displayTable(-5, 0, 10, 2.2, 1.1, [[0, 1], [0, 3], [1, 1], [4, 0], [2, 1], [3, 0]]);
  plant(-3.5, 0, 5.5); plant(3.5, 0, 5.5); plant(3.6, 0, -5.4, 1.2); plant(-3.6, 0, -5.4, 1.2);
  sofa(9.0, 0, -11, -Math.PI / 2, fabric2, 1.6); sofa(9.0, 0, -8.2, -Math.PI / 2, fabric2, 1.6); table(7.8, 0, -9.6, 0.8, 0.8);
  plant(6.8, 0, 0.5); plant(6.8, 0, -1.8);
  // カフェカウンター
  put(scene, box(3.0, 1.05, 0.7), oakD, 8.0, 0.525, 11.0); put(scene, box(3.1, 0.05, 0.8), white, 8.0, 1.075, 11.0); block(6.5, 9.5, 10.6, 11.4, 0);
  const cafe = put(scene, signGeo, signMat('カフェ'), 8.0, 2.2, 13.95); cafe.rotation.y = Math.PI;
  // 2F
  sofa(9.0, FH, -11, -Math.PI / 2, fabric, 1.8); sofa(9.0, FH, -8, -Math.PI / 2, fabric2, 1.8); table(7.8, FH, -9.5, 0.8, 1.0);
  for (const sx of [-8.2, -6.35]) { shelf(sx, FH, 9.3, Math.PI, (sx < -7 ? 3 : 4), 2, false); shelf(sx, FH, 9.68, 0, (sx < -7 ? 0 : 1), 5, false); }
  table(1.2, FH, 10, 4.6, 1.2, 0.72);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) put(scene, box(0.42, 0.45, 0.42), fabric2, -0.6 + i * 1.2, FH + 0.225, 10 + s * 0.95);
  sofa(9.0, FH, 10.5, -Math.PI / 2, fabric, 2.0); plant(9.0, FH, 8.2); plant(4.6, FH, 6.6);
}

// ---- 追加機能: 検索端末・ランキング・ガチャ・NPC ----
const ALL = GN.flatMap((g, gi) => GENRES[g].map((b, bi) => mkBook(b, g, PAL[(gi * 5 + bi * 3) % PAL.length])));
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const byTitle = t => ALL.find(b => b.t === t);
// ランキングは手入力のサンプル。本番では自サイトのクリック数などから作る想定
const RANKING = (window.SHOP_RANKING || []).map((r, i) => {
  if (typeof r === 'string') return byTitle(r);
  const hit = byTitle(r.title); if (hit) return hit;
  const b = mkBook([r.title, r.author, r.desc || '', (r.asin || '').trim(), {url: r.url || '', img: r.image || '', col: r.color || ''}], '売れ筋', PAL[(i * 7) % PAL.length]);
  ALL.push(b); return b;
}).filter(Boolean);
const RANK_TITLE = RAKUTEN ? '楽天ブックス 売れ筋ランキング' : '店主おすすめランキング';
const RANK_LEAD = RAKUTEN ? `楽天ブックスで今売れている順です（${SRC.updated || ''} 更新・毎朝入れ替え）。` : '店主が選んだ順位です。売上の順位ではありません。';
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
  block(x - 0.35, x + 0.35, z - 0.35, z + 0.35, y > 2 ? 1 : 0);
}

const rankC = document.createElement('canvas'); rankC.width = 1024; rankC.height = 576;
const rankT = tex(rankC), rankM = new THREE.MeshBasicMaterial({map: rankT});
let rankPage = 0, rankAt = 0;
function drawRank() {
  const g = rankC.getContext('2d'), w = 1024, h = 576;
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1b2b36'); gr.addColorStop(1, '#2c2219'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  if (rankPage < 2) {
    label(g, RANK_TITLE, 48, 62, RAKUTEN ? 42 : 50, '#f6eedc', 'left', 700, '"Shippori Mincho",serif');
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
  else { const yl = y > FH ? y - FH : y; put(g, box(0.1, yl - hgt / 2, 0.1), dark, 0, -yl / 2 - hgt / 4, -0.03); block(x - 0.35, x + 0.35, z - 0.35, z + 0.35, y > FH ? 1 : 0); }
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
  block(x - 0.4, x + 0.4, z - 0.4, z + 0.4, y > 2 ? 1 : 0);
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
  btn('とじる', closeTalk);
  $('talk').classList.add('open');
}
function closeTalk() { $('talk').classList.remove('open'); if (talking) talking.talkUntil = 0; talking = null; }

// モーダル
function openModal(html) { $('mbody').innerHTML = html; $('modal').classList.add('open'); }
function closeModal() { $('modal').classList.remove('open'); }
const bookRow = (b, extra = '', no = '') => `<li>${no ? `<span class="no">${no}</span>` : ''}<span class="sw" style="background:${esc(b.col)}"></span><span class="tt"><b>${esc(b.t)}</b><span>${esc(b.a)}・${esc(b.genre)}${extra}</span></span><span class="acts"><button class="sbtn" data-open="${ALL.indexOf(b)}">詳しく</button><a class="sbtn dark" href="${esc(buyUrl(b))}" target="_blank" rel="noopener sponsored">${b.url ? '楽天' : 'Amazon'}</a></span></li>`;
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
function saveWL() { try { localStorage.setItem('komorebi-list', JSON.stringify(WL.map(b => ({t: b.t, a: b.a, d: b.d, asin: b.asin, url: b.url, img: b.img, col: b.col, genre: b.genre})))); } catch (e) {} $('wln').textContent = WL.length; }
WL = WL.map(t => byTitle(typeof t === 'string' ? t : t.t) || (typeof t === 'object' && t && t.t ? (ALL.push(t), t) : null)).filter(Boolean);
document.getElementById('wln').textContent = WL.length;
function openWishlist() {
  openModal(`<h3>あとで買うリスト</h3><p class="lead">このブラウザにだけ保存されます。</p><ul class="res">${WL.length ? WL.map(b => bookRow(b).replace('<span class="acts">', `<span class="acts"><button class="sbtn" data-rm="${esc(b.t)}">外す</button>`)).join('') : '<li><span class="tt"><span>まだ入っていません。本を手に取って「あとで買う」を押すと、ここに並びます。</span></span></li>'}</ul><p class="disc">${esc(DISC)}</p>`);
}

function features() {
  kiosk(2.3, 0, 8.4, 0); kiosk(-2.0, FH, 7.4, 0);
  rankScreen(1.8, 3.4, -6.12, 0, 2.6, 1.46, 0.07);
  rankScreen(9.35, FH + 1.6, -4.5, -Math.PI / 2, 1.3, 0.73, 0);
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
}

// ---- 操作 ----
const keys = {}, ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const hl = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false}));
let hovered = null, drag = null, moveStick = null;
addEventListener('keydown', e => { if (e.code === 'Escape') { closeModal(); closePanel(); closeTalk(); return; } if (e.target.tagName === 'INPUT') return; keys[e.code] = true; });
addEventListener('keyup', e => keys[e.code] = false);
function pick(cx, cy) {
  ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, cam); ray.far = 7;
  for (const h of ray.intersectObjects([...rows, ...feats, ...occluders, ...props])) {
    const o = h.object;
    if (o.userData.action) return {o, action: o.userData.action};
    if (o.userData.flat) return {o, bk: o.userData.bk};
    if (!o.userData.segs) return null;
    const px = h.uv.x * CW, py = h.uv.y * CH, s = o.userData.segs.find(s => px >= s.x0 && px <= s.x1);
    if (s && py <= s.h) return {o, s, bk: s.bk};
  }
  return null;
}
function setHover(p) {
  if (hovered && hovered.o.userData.flat) hovered.o.position.y = hovered.o.userData.y0;
  hl.parent && hl.parent.remove(hl); hovered = p; cv.classList.toggle('hover', !!p);
  if (!p || p.action) return;
  if (p.o.userData.flat) { p.o.position.y = p.o.userData.y0 + 0.05; return; }
  const w = (p.s.x1 - p.s.x0) / PXM, h = p.s.h / PXM; hl.scale.set(w, h, 1);
  hl.position.set(((p.s.x0 + p.s.x1) / 2 / CW - 0.5) * PW, -PH / 2 + h / 2, 0.004); p.o.add(hl);
}
const stick = document.getElementById('stick'), knob = stick.firstElementChild;
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId);
  const p = {id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now()};
  if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.4 && !moveStick) { moveStick = {...p, dx: 0, dy: 0}; stick.style.display = 'block'; stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; }
  else drag = p;
});
cv.addEventListener('pointermove', e => {
  if (moveStick && e.pointerId === moveStick.id) { let dx = e.clientX - moveStick.sx, dy = e.clientY - moveStick.sy; const l = Math.hypot(dx, dy), m = 45; if (l > m) { dx *= m / l; dy *= m / l; } moveStick.dx = dx / m; moveStick.dy = dy / m; knob.style.transform = `translate(${dx}px,${dy}px)`; return; }
  if (drag && e.pointerId === drag.id) { yaw -= (e.clientX - drag.x) * 0.0045; pitch = Math.max(-1.3, Math.min(1.3, pitch - (e.clientY - drag.y) * 0.0045)); drag.x = e.clientX; drag.y = e.clientY; cv.style.cursor = 'grabbing'; }
  else if (e.pointerType === 'mouse') setHover(pick(e.clientX, e.clientY));
});
function tapAt(e) { const p = pick(e.clientX, e.clientY); if (p && p.action) { p.action(); return; } if (p) { setHover(p); openPanel(p.bk); } else if (panel.classList.contains('open')) closePanel(); }
function up(e) {
  if (moveStick && e.pointerId === moveStick.id) { const ms = moveStick; moveStick = null; stick.style.display = 'none'; knob.style.transform = ''; if (e.type === 'pointerup' && Math.hypot(ms.dx, ms.dy) < 0.15 && performance.now() - ms.t < 400) tapAt(e); return; }
  if (drag && e.pointerId === drag.id) { const tap = Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 8 && performance.now() - drag.t < 400; drag = null; cv.style.cursor = ''; if (tap && e.type === 'pointerup') tapAt(e); }
}
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
if (matchMedia('(pointer:coarse)').matches) document.getElementById('hint').textContent = '左側をなぞって歩く ・ 右側をなぞって見回す ・ 本や人、端末をタップ';

const panel = document.getElementById('panel'), $ = id => document.getElementById(id);
let cur = null;
function openPanel(b) {
  cur = b; closeModal();
  $('pcover').src = coverSrc(b); $('pcover').alt = coverAlt(b);
  $('ptitle').textContent = b.t; $('pauthor').textContent = b.a; $('pgenre').textContent = b.genre; $('pdesc').textContent = b.d;
  $('pbuy').href = buyUrl(b); $('pbuy').textContent = buyLabel(b); syncWLBtn(); panel.classList.add('open'); $('hint').style.opacity = 0;
}
function syncWLBtn() { $('pwl').textContent = cur && WL.some(x => x.t === cur.t) ? 'リストに入っています（外す）' : 'あとで買うリストに入れる'; }
$('pwl').addEventListener('click', () => { if (!cur) return; const i = WL.findIndex(x => x.t === cur.t); if (i >= 0) WL.splice(i, 1); else WL.push(byTitle(cur.t) || cur); saveWL(); syncWLBtn(); });
$('pdisc').textContent = DISC;
if (RAKUTEN) { $('sub').textContent = `楽天ブックスの売れ筋を毎朝入れ替え（${SRC.updated || ''}）`; $('pcredit').hidden = false; }
function closePanel() { panel.classList.remove('open'); setHover(null); }
$('close').addEventListener('click', closePanel);
$('wl').addEventListener('click', openWishlist);
$('mclose').addEventListener('click', closeModal);
$('modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
$('mbody').addEventListener('click', e => {
  const t = e.target.closest('[data-open],[data-go],[data-rm],[data-gacha]'); if (!t) return;
  if (t.dataset.open) openPanel(ALL[+t.dataset.open]);
  else if (t.dataset.go) goShelf(t.dataset.go);
  else if (t.dataset.rm) { WL = WL.filter(b => b.t !== t.dataset.rm); saveWL(); openWishlist(); }
  else if (t.dataset.gacha) openGacha();
});
function goShelf(g) { const s = spots[g]; if (!s) return; cam.position.set(s.x + Math.sin(s.rot) * 2.0, s.y + 1.6, s.z + Math.cos(s.rot) * 2.0); gy = s.y; yaw = s.rot; pitch = 0.05; closeModal(); }
function go(lv) { if (lv) { cam.position.set(6.8, FH + 1.6, -4.5); gy = FH; yaw = Math.PI * 0.75; pitch = -0.15; } else { cam.position.set(0, 1.6, 12.3); gy = 0; yaw = 0; pitch = 0.08; } }
$('f1').addEventListener('click', () => go(0)); $('f2').addEventListener('click', () => go(1));

function hit(x, z, lv) { const r = 0.3, fy = lv ? FH : 0; return blocks.some(b => b[4] === lv && x > b[0] - r && x < b[1] + r && z > b[2] - r && z < b[3] + r) || npcs.some(n => Math.abs(n.g.position.y - fy) < 1 && Math.hypot(n.g.position.x - x, n.g.position.z - z) < 0.5); }
function tryMove(nx, nz) { const g = groundAt(nx, nz, gy); if (g === null || Math.abs(g - gy) > 0.6 || hit(nx, nz, gy > 2.2 ? 1 : 0)) return false; cam.position.x = nx; cam.position.z = nz; gy = g; return true; }
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
addEventListener('resize', resize);

let last = performance.now(), lvShown = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  let f = 0, s = 0;
  if (keys.KeyW || keys.ArrowUp) f += 1; if (keys.KeyS || keys.ArrowDown) f -= 1;
  if (keys.KeyD) s += 1; if (keys.KeyA) s -= 1;
  if (keys.ArrowLeft) yaw += 1.8 * dt; if (keys.ArrowRight) yaw -= 1.8 * dt;
  if (moveStick) { f -= moveStick.dy; s += moveStick.dx; }
  if (f || s) {
    const sp = 3 * dt * (keys.ShiftLeft ? 1.8 : 1), sn = Math.sin(yaw), cs = Math.cos(yaw), p = cam.position;
    const dx = (-sn * f + cs * s) * sp, dz = (-cs * f - sn * s) * sp;
    tryMove(p.x + dx, p.z); tryMove(p.x, p.z + dz);
  }
  cam.position.y += (gy + 1.6 - cam.position.y) * Math.min(1, dt * 12);
  const lv = gy > 2.2 ? 1 : 0; if (lv !== lvShown) { lvShown = lv; $('f1').classList.toggle('on', !lv); $('f2').classList.toggle('on', !!lv); }
  updateNPC(dt, now);
  if (talking && (talking.g.position.distanceTo(cam.position) > 5)) closeTalk();
  if (now - rankAt > 6000) { rankAt = now; rankPage = (rankPage + 1) % 3; drawRank(); }
  if (handle && spinUntil > now) handle.rotation.z += dt * 14;
  cam.rotation.set(pitch, yaw, 0);
  renderer.render(scene, cam);
  requestAnimationFrame(loop);
}

(document.fonts ? Promise.race([document.fonts.load('700 30px "Shippori Mincho"'), new Promise(r => setTimeout(r, 2500))]) : Promise.resolve()).then(() => {
  building(); layout(); features(); resize(); $('load').remove(); requestAnimationFrame(loop);
});
}
