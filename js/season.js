// 季節のイベント棚: 日付で特集が入れ替わる飾り棚（入口の右の壁ぎわ。平積みの台ではない）
// 中身は data/events.js。URL に ?season=12-24 を付けると、その日の特集を試しに見られます。
(() => {
const K = window.KOMOREBI; if (!K) return;
const EVENTS = window.SHOP_EVENTS || [];
const md = d => String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const inRange = (t, a, b) => a <= b ? t >= a && t <= b : t >= a || t <= b; // 年をまたぐ期間にも対応
function todayEvent() {
  const q = new URLSearchParams(location.search).get('season');
  const t = /^\d\d-\d\d$/.test(q || '') ? q : md(new Date());
  return EVENTS.find(e => inRange(t, e.from, e.to)) || {name: '店主の特集', lead: '今月の店主のおすすめ。', deco: 'none', color: '#3d5a3a', accent: '#f6eedc', titles: [], genres: []};
}

function pickBooks(A, ev, n = 6) {
  const out = [], add = b => { if (b && !out.includes(b) && out.length < n) out.push(b); };
  (ev.titles || []).forEach(t => add(A.ALL.find(b => b.t === t)));
  const pool = A.ALL.filter(b => (ev.genres || []).some(k => b.genre.includes(k)));
  pool.sort(() => Math.random() - 0.5).forEach(add);
  A.RANKING.forEach(add); // まだ足りなければ、ランキングの本で埋める
  [...A.ALL].sort(() => Math.random() - 0.5).forEach(add);
  return out;
}

function bannerCanvas(A, ev) {
  return A.canvas(1024, 300, (g, w, h) => {
    g.fillStyle = ev.color; g.fillRect(0, 0, w, h);
    g.strokeStyle = ev.accent; g.lineWidth = 6; g.strokeRect(18, 18, w - 36, h - 36);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = ev.accent; g.font = '700 30px "Zen Kaku Gothic New",sans-serif'; g.fillText('季節の特集', w / 2, 62);
    g.fillStyle = '#fbf6ec'; let size = 84; g.font = `700 ${size}px "Shippori Mincho",serif`;
    while (g.measureText(ev.name).width > w - 120 && size > 40) { size -= 4; g.font = `700 ${size}px "Shippori Mincho",serif`; }
    g.fillText(ev.name, w / 2, 150);
    g.fillStyle = ev.accent; g.font = '400 34px "Zen Kaku Gothic New",sans-serif'; g.fillText((ev.lead || '') + '　▶ 一覧を見る', w / 2, 236);
  });
}

// 台の飾り（どれも簡単な形の組み合わせ）
function deco(A, kind, x, y, z) {
  const {THREE, scene, put, M} = A, g = new THREE.Group();
  if (kind === 'tree') {
    [[0.34, 0.5, 0.25], [0.27, 0.42, 0.55], [0.18, 0.34, 0.82]].forEach(([r, h, yy]) => put(g, new THREE.ConeGeometry(r, h, 16), M(0x2f6a3e), 0, yy, 0));
    put(g, new THREE.CylinderGeometry(0.04, 0.05, 0.12, 8), M(0x6a4a2a), 0, 0.06, 0);
    const star = put(g, new THREE.OctahedronGeometry(0.06), new THREE.MeshBasicMaterial({color: 0xffd75a}), 0, 1.03, 0); star.scale.y = 1.4;
    const cols = [0xd8423a, 0xf2c14e, 0x4a7fd0, 0xf6f2ea];
    for (let i = 0; i < 14; i++) { const a = i * 2.4, yy = 0.2 + (i % 7) * 0.1, r = 0.3 - yy * 0.25; put(g, new THREE.SphereGeometry(0.028, 8, 6), new THREE.MeshBasicMaterial({color: cols[i % 4]}), Math.cos(a) * r, yy, Math.sin(a) * r); }
  } else if (kind === 'pumpkin') {
    [[0, 0, 0.16], [0.26, 0, 0.11], [-0.22, 0.05, 0.09]].forEach(([dx, dz, r]) => { const p = put(g, new THREE.SphereGeometry(r, 16, 10), M(0xe07a2a), dx, r * 0.8, dz); p.scale.y = 0.75; put(g, new THREE.CylinderGeometry(0.015, 0.02, 0.06, 6), M(0x4a6a2a), dx, r * 1.45, dz); });
  } else if (kind === 'leaf') {
    put(g, new THREE.CylinderGeometry(0.07, 0.09, 0.28, 12), M(0xe9e2d4), 0, 0.14, 0);
    const cols = [0xd8602a, 0xe8a03a, 0xb8402a, 0xc8a050];
    for (let i = 0; i < 9; i++) { const a = i * 0.7; put(g, new THREE.SphereGeometry(0.07, 8, 6), M(cols[i % 4]), Math.cos(a) * 0.12, 0.42 + (i % 3) * 0.08, Math.sin(a) * 0.12); }
  } else if (kind === 'flower') {
    put(g, new THREE.CylinderGeometry(0.07, 0.09, 0.28, 12), M(0xe9e2d4), 0, 0.14, 0);
    const cols = [0xf2a7b8, 0xffffff, 0xf6d36a, 0xe87a90];
    for (let i = 0; i < 9; i++) { const a = i * 0.7; put(g, new THREE.SphereGeometry(0.055, 8, 6), M(cols[i % 4]), Math.cos(a) * 0.11, 0.42 + (i % 3) * 0.07, Math.sin(a) * 0.11); }
    for (let i = 0; i < 5; i++) put(g, new THREE.SphereGeometry(0.06, 8, 6), M(0x6f9a5a), Math.cos(i * 1.3) * 0.08, 0.34, Math.sin(i * 1.3) * 0.08);
  } else return;
  g.position.set(x, y, z); g.scale.setScalar(0.9); scene.add(g);
}

function openList(A, ev, books) {
  const DISC = A.DISC, esc = A.esc;
  A.openModal(`<h3>${esc(ev.name)}</h3><p class="lead">季節の特集・${esc(ev.lead || '')}</p><ul class="res">${books.map(b => `<li><span class="sw" style="background:${esc(b.col)}"></span><span class="tt"><b>${esc(b.t)}</b><span>${esc(b.a)}・${esc(b.genre)}</span></span><span class="acts"><button class="sbtn" data-open="${A.ALL.indexOf(b)}">詳しく</button><a class="sbtn dark" href="${esc(b.url || A.amazonUrl(b))}" target="_blank" rel="noopener sponsored">${b.url ? '楽天' : 'Amazon'}</a></span></li>`).join('')}</ul><p class="disc">${esc(DISC)}</p>`);
}

K.ready(A => {
  const {THREE, scene, put, box, tex, M, oak, oakD, block, feats, prop, coverCanvas} = A;
  const ev = todayEvent(), books = pickBooks(A, ev);
  // 季節の飾り棚: 入口の右の壁ぎわ（場所は js/app.js の PLACES.season）。表紙を見せて2段に立てる。平積みの台ではない
  const P = (A.PLACES || {}).season || {x: 1.55, z: 8.6, w: 0.8, d: 0.36}, x = P.x, z = P.z, w = P.w, d = P.d, h = 0.9;
  put(scene, box(w, h, d), oakD, x, h / 2, z); put(scene, box(w + 0.04, 0.04, d + 0.04), oak, x, h + 0.02, z);
  const cloth = new THREE.MeshLambertMaterial({color: new THREE.Color(ev.color)});
  put(scene, box(w * 0.96, 0.3, 0.012), cloth, x, h - 0.2, z - d / 2 - 0.007); // 前に季節の色の布
  put(scene, box(w, 0.03, 0.14), oak, x, 1.42, z + d / 2 - 0.07); // 壁の小さな棚板
  block(x - w / 2, x + w / 2, z - d / 2, z + d / 2);
  const pageM = M(0xeee4cc), open = () => openList(A, ev, books);
  books.slice(0, 5).forEach((b, i) => {
    const up = i >= 2, k = up ? i - 2 : i, cx = up ? x - w / 2 + (w / 3) * (k + 0.5) : x - w / 2 + 0.15 + k * 0.24, y = up ? 1.44 : h + 0.04, cz = up ? z + d / 2 - 0.1 : z + 0.02;
    const m = put(scene, box(0.2, 0.28, 0.025), [pageM, pageM, pageM, pageM, pageM, new THREE.MeshLambertMaterial({map: tex(coverCanvas(b, b.col))})], cx, y + 0.14, cz);
    m.rotation.x = 0.18; m.userData = {bk: b, flat: true, y0: y, noPop: true}; feats.push(m);
  });
  const n0 = scene.children.length; deco(A, ev.deco, x + w / 2 - 0.1, h + 0.04, z + 0.06);
  if (scene.children.length > n0) scene.children[scene.children.length - 1].scale.setScalar(0.55); // 小さな飾り棚に合わせて小さく
  // 看板: 壁に掛けた額（クリックで一覧）
  const bm = new THREE.MeshBasicMaterial({map: tex(bannerCanvas(A, ev))}), banner = new THREE.Group();
  put(banner, box(1.0, 0.3, 0.03), [oakD, oakD, oakD, oakD, oakD, bm], 0, 0, 0);
  banner.position.set(x, 1.9, z + d / 2 - 0.03); scene.add(banner); prop(banner, open);
  K.season = {event: ev, books}; // 他の機能（シェアなど）から使えるように
});
})();
