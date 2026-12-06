// ===== CD（平積み③「店主のおすすめ盤」） =====
// データは data/cds.js（window.SHOP_CDS / SHOP_CD_PICKS）。置き場所は js/app.js の PLACES.cd / PLACES.listen。
// 置くもの: おすすめ盤の平台と看板、カウンターの端のレコードプレーヤー（どちらも押すと試聴コーナーの一覧）。
// CDは検索端末やランキングの「ジャンルから探す」からも全部見られます。
// 購入はAmazonのミュージック（CD）へのアソシエイトリンク（IDは js/config.js の1か所だけ）。
// ジャケットは店内で自動で描いたイメージで、実際のジャケット画像は使いません。
(() => {
  const K = window.KOMOREBI, DATA = window.SHOP_CDS;
  if (!K || !DATA) return;
  const GENRES = Object.keys(DATA);
  // 色はジャンルごとの雰囲気で
  const TONE = {
    'ジャズ': ['#1f2f4a', '#2a2a2a', '#7a2e2a', '#3d5a6b', '#c9b48a', '#e8b85a'],
    'クラシック': ['#f2ece0', '#e9dcc0', '#7a5a3a', '#2f4a6b', '#d8cdb8', '#8a3a3a'],
    '邦楽・シティポップ': ['#8ec5e0', '#f2a6a0', '#f4d58a', '#5a7fc0', '#e8f0ee', '#d77a9a'],
    '洋楽': ['#b8603a', '#3d5a3a', '#e8b85a', '#5a4a7a', '#f4f0e6', '#2f4a6b'],
    'サントラ・環境音楽': ['#c9d6d0', '#8aa0a8', '#e9e4d8', '#6f9a7a', '#a8b8d0', '#f2ece0'],
  };
  const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
  const tone = (g, i) => { const t = TONE[g] || TONE['洋楽']; return t[((i % t.length) + t.length) % t.length]; };
  const light = col => { const n = parseInt(col.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) > 150; };

  // ---- ジャケット（正方形のイメージを自動で描く） ----
  const jCache = {};
  function jacketCanvas(cd) {
    if (jCache[cd.t]) return jCache[cd.t];
    const h = hash(cd.t + cd.a), S = 300, bg = tone(cd.genre, h), fg = tone(cd.genre, h + 2), ac = tone(cd.genre, h + 4);
    const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, S, S);
    const st = h % 6; g.fillStyle = fg; g.strokeStyle = fg;
    if (st === 0) { g.beginPath(); g.arc(S * 0.62, S * 0.4, S * 0.26, 0, 7); g.fill(); g.fillStyle = ac; g.beginPath(); g.arc(S * 0.62, S * 0.4, S * 0.08, 0, 7); g.fill(); }
    else if (st === 1) { for (let i = 0; i < 7; i++) { g.globalAlpha = 0.25 + (i % 3) * 0.25; g.fillRect(0, 26 + i * 26, S, 12); } g.globalAlpha = 1; }
    else if (st === 2) { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j + h) % 3 ? fg : ac; g.fillRect(30 + i * 52, 22 + j * 40, 40, 28); } }
    else if (st === 3) { g.beginPath(); g.moveTo(0, S * 0.55); g.lineTo(S, S * 0.1); g.lineTo(S, S * 0.32); g.lineTo(0, S * 0.77); g.fill(); }
    else if (st === 4) { g.lineWidth = 3; for (let r = 18; r < 130; r += 12) { g.beginPath(); g.arc(S * 0.5, S * 0.38, r, 0, 7); g.stroke(); } g.fillStyle = ac; g.beginPath(); g.arc(S * 0.5, S * 0.38, 16, 0, 7); g.fill(); }
    else { const gr = g.createLinearGradient(0, 0, 0, S * 0.7); gr.addColorStop(0, fg); gr.addColorStop(1, bg); g.fillStyle = gr; g.fillRect(0, 0, S, S * 0.7); g.fillStyle = ac; g.fillRect(0, S * 0.62, S, 3); }
    // 文字
    const ink = light(bg) ? '#2b2118' : '#f6eedc';
    g.fillStyle = light(bg) ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.28)'; g.fillRect(0, S - 92, S, 92);
    g.fillStyle = ink; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    let fs = 30; g.font = `700 ${fs}px "Shippori Mincho",serif`; while (g.measureText(cd.t).width > S - 32 && fs > 13) { fs -= 1; g.font = `700 ${fs}px "Shippori Mincho",serif`; }
    g.fillText(cd.t, 16, S - 46);
    g.font = '400 17px "Zen Kaku Gothic New",sans-serif'; g.fillText(cd.a.length > 28 ? cd.a.slice(0, 27) + '…' : cd.a, 16, S - 18);
    return jCache[cd.t] = c;
  }

  // CDの一覧（パネル・リスト・検索用）。kind:'cd' でパネルの文言とリンク先がCD用になる
  const CDS = GENRES.flatMap(g => DATA[g].map((d, i) => ({kind: 'cd', t: d.title, a: d.artist, d: d.desc || '', asin: (d.asin || '').trim(), genre: g, col: tone(g, hash(d.title + d.artist))})));
  CDS.forEach(cd => { cd.jacket = () => jacketCanvas(cd); });
  K.extraItems.push(...CDS);
  const PICKS = (window.SHOP_CD_PICKS || []).map(t => CDS.find(c => c.t === t)).filter(Boolean);

  K.ready(A => {
    const {THREE, scene, put, box, M, oak, oakD, dark, esc} = A;
    const P = (A.PLACES || {}).cd || {x: 3.4, z: 1.6, w: 2.2, d: 1.1}, L = (A.PLACES || {}).listen;
    const plastic = M(0x2b2620), h = 0.75;

    // ---- CDのおすすめ盤の平台（平積み③） ----
    put(scene, box(P.w, 0.05, P.d), oak, P.x, h, P.z); put(scene, box(P.w * 0.7, h, P.d * 0.6), oakD, P.x, h / 2, P.z);
    put(scene, box(P.w * 0.98, 0.012, P.d * 0.5), M(0x1f2f3a), P.x, h + 0.031, P.z); // 真ん中に紺の布
    A.block(P.x - P.w / 2, P.x + P.w / 2, P.z - P.d / 2, P.z + P.d / 2);
    const flatList = (PICKS.length ? PICKS : CDS).slice(0, 8);
    flatList.forEach((cd, i) => {
      const per = Math.ceil(flatList.length / 2), cx = P.x - P.w / 2 + (P.w / per) * (i % per + 0.5), cz = P.z + (i < per ? 0.27 : -0.27);
      const top = new THREE.MeshLambertMaterial({map: A.tex(jacketCanvas(cd))});
      const m = put(scene, box(0.26, 0.02, 0.26), [plastic, plastic, top, plastic, plastic, plastic], cx, h + 0.04, cz);
      m.rotation.y = (i < per ? 0 : Math.PI) + ((i * 37) % 10 - 5) * 0.03; m.userData = {bk: cd, flat: true, y0: h + 0.04, table: 'CDの平台'}; A.feats.push(m);
    });
    // 天井から下げた看板（両面）。クリックで試聴コーナーの一覧
    const bm = new THREE.MeshBasicMaterial({map: A.tex(A.canvas(1024, 300, (g, w, hh) => { g.fillStyle = '#1f2f3a'; g.fillRect(0, 0, w, hh); g.strokeStyle = '#c9a86a'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, hh - 28); g.fillStyle = '#fff8ea'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 84px "Shippori Mincho",serif'; g.fillText('店主のおすすめ盤', w / 2, 120); g.fillStyle = '#e8c87a'; g.font = '400 34px "Zen Kaku Gothic New",sans-serif'; g.fillText('CD・ジャケットは店内で描いたイメージ　▶ 一覧を見る', w / 2, 214); }))});
    const bn = new THREE.Group();
    put(bn, box(1.9, 0.56, 0.03), [oakD, oakD, oakD, oakD, bm, bm], 0, 0, 0);
    [-0.8, 0.8].forEach(dx => put(bn, new THREE.CylinderGeometry(0.006, 0.006, 1.2), dark, dx, 0.88, 0));
    bn.position.set(P.x, 2.45, P.z); scene.add(bn); A.prop(bn, openListen);

    // ---- カウンターの端のレコードプレーヤー（試聴コーナーの一覧） ----
    if (L) {
      const rp = new THREE.Group();
      put(rp, box(0.42, 0.1, 0.34), oakD, 0, 0.05, 0);
      put(rp, new THREE.CylinderGeometry(0.14, 0.14, 0.012, 32), M(0x141414), -0.04, 0.106, 0);
      put(rp, new THREE.CylinderGeometry(0.045, 0.045, 0.014, 20), M(0xd8b46a), -0.04, 0.112, 0);
      put(rp, box(0.02, 0.012, 0.2), M(0xcfcfcf), 0.15, 0.12, 0.02).rotation.y = 0.4;
      rp.position.set(L.x, L.y, L.z); rp.rotation.y = -Math.PI / 2; scene.add(rp); A.prop(rp, openListen);
    }
    // ---- 試聴コーナーの一覧 ----
    function openListen() {
      const row = cd => `<li><img src="${jacketCanvas(cd).toDataURL()}" alt="" width="44" height="44" style="border-radius:3px;flex:none"><span class="tt"><b>${esc(cd.t)}</b><span>${esc(cd.a)}・${esc(cd.genre)}</span></span><span class="acts"><button class="sbtn" data-item="${esc(cd.t)}">詳しく</button><a class="sbtn dark" href="${esc(A.amazonUrl(cd))}" target="_blank" rel="noopener sponsored">Amazon</a></span></li>`;
      A.openModal(`<h3>試聴コーナー</h3><p class="lead">店主のおすすめ盤です（売上の順位ではありません）。曲の試聴は、Amazonの商品ページでできるものがあります。</p><ul class="res">${(PICKS.length ? PICKS : CDS.slice(0, 6)).map(row).join('')}</ul>
        <p style="margin:18px 0 4px;font-weight:700">ジャンルから探す</p><div class="acts">${GENRES.map(g => `<button class="sbtn" data-cdg="${esc(g)}">${esc(g)}</button>`).join('')}</div><ul class="res" id="cdg"></ul><p class="disc">${esc(A.DISC)}</p>`);
      A.$('mbody').querySelectorAll('[data-cdg]').forEach(b => b.addEventListener('click', () => { A.$('cdg').innerHTML = CDS.filter(c => c.genre === b.dataset.cdg).map(row).join(''); }));
    }

    // CDのパネルでは「この本をシェア」を隠す（シェアは本だけ）
    K.panelHooks.push(b => { const s = document.getElementById('pshare'); if (s) s.style.display = b && b.kind === 'cd' ? 'none' : ''; });
  });
})();
