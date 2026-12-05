// ===== 3F「CDコーナー」 =====
// データは data/cds.js（window.SHOP_CDS / SHOP_CD_PICKS）。3Fの床・壁・階段は js/app.js にあります。
// 置くもの: 壁と島のCDラック（背の文字が見える）、面陳のジャケット、窓ぎわの試聴コーナー、
//           店主のおすすめ盤の平台、窓辺のラウンジ、店員さん。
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
    const {THREE, scene, F3, H3, put, box, M, oak, oakD, dark, fabric, fabric2, esc} = A;
    const Y = F3, LV = 2, G = new THREE.Group(); scene.add(G);
    const blk = (x0, x1, z0, z1) => A.block(x0, x1, z0, z1, LV);
    const rowsL = [], jackets = new Map();
    const plastic = M(0x2b2620), shelfM = M(0xe6d2b4);

    // ---- CDの背が並ぶ段のテクスチャ（ジャンル×4種類） ----
    // 背の文字が読めるよう、実物より太く・高めの背にして、2倍の解像度で描く。クリックで1枚ずつ選べる
    // 当たり判定の座標は本の段と同じ（幅1536）で持つ
    const CW = 1536, CHC = 200, SC = 2, RH = 0.22, rowCache = {};
    function cdRow(gi, v) {
      const k = gi + '-' + v; if (rowCache[k]) return rowCache[k];
      const g0 = GENRES[gi], list = CDS.filter(c => c.genre === g0), segs = []; let sd = 50 + gi * 31 + v * 7;
      const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      const c = document.createElement('canvas'); c.width = CW * SC; c.height = CHC * SC; const g = c.getContext('2d'); g.scale(SC, SC);
      let x = 6, last = -1;
      while (x < CW - 40) {
        let i = Math.floor(r() * list.length); if (i === last && list.length > 1) i = (i + 1) % list.length; last = i; // 同じCDが続きすぎないように
        const cd = list[i], th = r() < 0.15 ? 38 : 30, hh = 182, top = CHC - hh, col = cd.col;
        g.fillStyle = '#1e1a16'; g.fillRect(x, top, th, hh); // ケースのふち
        g.fillStyle = col; g.fillRect(x + 1.5, top + 2, th - 3, hh - 4);
        const ink = light(col) ? '#17110b' : '#ffffff', sub = light(col) ? 'rgba(23,17,11,.7)' : 'rgba(255,255,255,.78)';
        if (/^[\x00-\x7F]+$/.test(cd.t)) { // 英語のタイトルは横倒しで（洋盤の背と同じ向き）
          g.save(); g.translate(x + th / 2, top + 8); g.rotate(Math.PI / 2); g.textBaseline = 'middle'; g.textAlign = 'left';
          let fs = th > 32 ? 17 : 15; g.font = `700 ${fs}px "Zen Kaku Gothic New",sans-serif`;
          while (g.measureText(cd.t).width > hh - 16 && fs > 10) g.font = `700 ${--fs}px "Zen Kaku Gothic New",sans-serif`;
          g.fillStyle = ink; g.fillText(cd.t, 0, th > 32 ? -6 : -4);
          g.font = `400 ${Math.min(10, fs - 3)}px "Zen Kaku Gothic New",sans-serif`; g.fillStyle = sub; g.fillText(cd.a, 0, th > 32 ? 9 : 8);
          g.restore();
        } else { // 日本語は縦書き。入りきらない分は「…」
          // 「作曲家：曲名」は曲名だけを背に（作曲家は下に小さく出る）。長いものは少し縮め、それでも入らなければ「…」
          const name = cd.t.includes('：') ? cd.t.split('：').slice(1).join('：') : cd.t, ch = [...name];
          const fs = th > 32 ? 18 : 16, t = ch.length > 11 ? ch.slice(0, 10).join('') + '…' : name;
          g.fillStyle = ink; A.vText(g, t, x + th / 2, top + 6, fs, hh - 38);
          g.fillStyle = sub; A.vText(g, [...cd.a].slice(0, 3).join(''), x + th / 2, CHC - 34, 9, 30);
        }
        segs.push({x0: x, x1: x + th, h: 360, bk: cd});
        x += th + 1;
        if (r() < 0.04) x += 20 + r() * 30; // ところどころ抜けている
      }
      const m = new THREE.MeshLambertMaterial({map: A.tex(c), alphaTest: 0.5});
      return rowCache[k] = {m, segs};
    }
    const rowGeo = new THREE.PlaneGeometry(1.7, 0.4), ROWS = RH / 0.4;

    // ジャケットの面（タイトルごとにまとめて描く）
    const jMat = {}, jGeo = new THREE.PlaneGeometry(0.14, 0.14);
    const jacketMat = cd => jMat[cd.t] || (jMat[cd.t] = new THREE.MeshLambertMaterial({map: A.tex(jacketCanvas(cd))}));
    function faceOut(parent, cd, x, y, z, tilt = -0.14) {
      const holder = new THREE.Group(); holder.position.set(x, y, z); holder.rotation.x = tilt; parent.add(holder);
      put(holder, box(0.145, 0.145, 0.012), plastic, 0, 0.0725, -0.007);
      const f = put(holder, jGeo, jacketMat(cd), 0, 0.0725, 0.0005);
      if (!jackets.has(cd)) jackets.set(cd, []); jackets.get(cd).push(f);
    }
    const sigCache = {};
    const headMat = text => sigCache[text] || (sigCache[text] = new THREE.MeshLambertMaterial({map: A.tex(A.canvas(1024, 160, (g, w, h) => { g.fillStyle = '#2b2620'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; let fs = 88; g.font = `700 ${fs}px "Shippori Mincho",serif`; while (g.measureText(text).width > w - 50 && fs > 36) g.font = `700 ${--fs}px "Shippori Mincho",serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2); }))}));

    // ---- CDラック ----
    // n: 段の数。face: 上に面陳するジャケットの数。head: 上に看板を付けるか
    function cdRack(x, z, rot, gi, sd, n, face, head) {
      gi = ((gi % GENRES.length) + GENRES.length) % GENRES.length;
      const W = 1.8, D = 0.34, base = 0.12, rh = RH + 0.03, top = base + n * rh, g = new THREE.Group();
      put(g, box(W, top + 0.02, 0.03), oakD, 0, (top + 0.02) / 2, -D / 2 + 0.015);
      [-1, 1].forEach(s => put(g, box(0.05, top + 0.26, D), oak, s * (W / 2 - 0.025), (top + 0.26) / 2, 0));
      put(g, box(W - 0.1, base, D - 0.02), oakD, 0, base / 2, 0.01);
      for (let i = 0; i <= n; i++) put(g, box(W - 0.1, 0.018, D), shelfM, 0, base + i * rh, 0);
      for (let i = 0; i < n; i++) {
        const rt = cdRow(gi, (sd + i) % 4), y0 = base + i * rh + 0.009;
        const r = put(g, rowGeo, rt.m, 0, y0 + RH / 2, D / 2 - 0.05); r.scale.y = ROWS; r.userData.segs = rt.segs; rowsL.push(r);
      }
      // 面陳: 上の棚板にジャケットを立てる
      const list = CDS.filter(c => c.genre === GENRES[gi]);
      for (let i = 0; i < face; i++) faceOut(g, list[(sd + i * 3) % list.length], -W / 2 + W / face * (i + 0.5), top + 0.012, 0.04);
      if (head) { put(g, box(W, 0.2, 0.04), dark, 0, top + 0.38, -D / 2 + 0.02); put(g, new THREE.PlaneGeometry(1.1, 0.17), headMat(GENRES[gi]), 0, top + 0.38, -D / 2 + 0.045); }
      g.position.set(x, Y, z); g.rotation.y = rot; G.add(g);
      const side = Math.abs(Math.sin(rot)) > 0.5, hx = side ? D / 2 : W / 2, hz = side ? W / 2 : D / 2;
      blk(x - hx, x + hx, z - hz, z + hz);
    }

    // 壁ぎわ: 西の壁と北の壁に、背の高いラック（看板つき）
    for (let i = 0; i < 14; i++) cdRack(-9.8, -12.6 + i * 1.85, Math.PI / 2, Math.floor(i / 3), i, 6, 6, true);
    for (let i = 0; i < 9; i++) cdRack(-8.15 + i * 1.85, -13.8, 0, Math.floor(i / 2) + 2, i + 3, 6, 6, true);
    // 島: 腰より少し高いラックを背中合わせに。両側からジャンルを選べる
    [[-5.6, 0], [-1.8, 1], [2.0, 2]].forEach(([xc, j]) => [[-10.4, -8.55, -6.7], [-1.4, 0.45, 2.3]].forEach((zs, b) => zs.forEach((z, k) => {
      cdRack(xc + 0.18, z, Math.PI / 2, j + b * 2, k + j, 5, 5, false);
      cdRack(xc - 0.18, z, -Math.PI / 2, j + b * 2 + 1, k + j + 2, 5, 5, false);
    })));
    // 島の端にジャンルの札（両面）
    [[-5.6, 0], [-1.8, 1], [2.0, 2]].forEach(([xc, j]) => [[-11.3, -5.8, 0], [-2.3, 3.2, 1]].forEach(([z0, z1, b]) => {
      const t = GENRES[(j + b * 2) % GENRES.length] + '／' + GENRES[(j + b * 2 + 1) % GENRES.length];
      [[z0, Math.PI, -1], [z1, 0, 1]].forEach(([z, rot, s]) => {
        put(G, box(1.24, 0.26, 0.02), dark, xc, Y + 1.85, z);
        const p = put(G, new THREE.PlaneGeometry(1.2, 0.19), headMat(t), xc, Y + 1.85, z + s * 0.012); p.rotation.y = rot;
        put(G, box(0.03, 0.4, 0.03), dark, xc, Y + 1.55, z);
      });
    }));

    // ---- 店主のおすすめ盤の平台（階段を上がってすぐ） ----
    A.table(5.4, Y, 9.6, 2.4, 1.2, 0.75);
    const flatList = (PICKS.length ? PICKS : CDS).slice(0, 8);
    flatList.forEach((cd, i) => {
      const per = Math.ceil(flatList.length / 2), cx = 5.4 - 1.2 + (2.4 / per) * (i % per + 0.5), cz = 9.6 + (i < per ? -0.3 : 0.3);
      const top = new THREE.MeshLambertMaterial({map: A.tex(jacketCanvas(cd))});
      const m = put(scene, box(0.26, 0.02, 0.26), [plastic, plastic, top, plastic, plastic, plastic], cx, Y + 0.79, cz);
      m.rotation.y = ((i * 37) % 10 - 5) * 0.03; m.userData = {bk: cd, flat: true, y0: Y + 0.79}; A.feats.push(m);
    });
    A.sign('店主のおすすめ盤', 5.4, Y + 1.25, 9.0, Math.PI, 0.8, true);
    A.sign('店主のおすすめ盤', 5.4, Y + 1.25, 10.2, 0, 0.8);

    // ---- 試聴コーナー（東の窓ぎわ） ----
    const bar = new THREE.Group();
    put(bar, box(0.6, 1.0, 5.8), oakD, 0, 0.5, 0); put(bar, box(0.7, 0.05, 5.9), oak, 0, 1.025, 0);
    const scrM = PICKS.length ? PICKS : CDS.slice(0, 4);
    [-2.1, -0.7, 0.7, 2.1].forEach((dz, i) => {
      const cd = scrM[i % scrM.length];
      // 小さな画面（ジャケットと「試聴」）
      const scr = A.canvas(256, 200, (g, w, h) => { g.fillStyle = '#1b2b36'; g.fillRect(0, 0, w, h); g.drawImage(jacketCanvas(cd), 14, 30, 140, 140); A.label(g, '試聴', 210, 60, 30, '#f6eedc', 'center', 700, '"Shippori Mincho",serif'); A.label(g, '▶', 210, 120, 40, '#e8b85a', 'center'); });
      put(bar, box(0.04, 0.34, 0.44), dark, 0.05, 1.25, dz);
      const p = put(bar, new THREE.PlaneGeometry(0.4, 0.31), new THREE.MeshBasicMaterial({map: A.tex(scr)}), 0.025, 1.25, dz); p.rotation.y = -Math.PI / 2;
      // ヘッドホン
      const hp = new THREE.Group();
      const band = put(hp, new THREE.TorusGeometry(0.09, 0.012, 8, 20, Math.PI), plastic, 0, 0.0, 0); band.rotation.y = Math.PI / 2;
      [-1, 1].forEach(s => put(hp, new THREE.CylinderGeometry(0.045, 0.045, 0.03, 16), plastic, 0, -0.01, s * 0.09).rotation.x = Math.PI / 2);
      hp.position.set(-0.18, 1.1, dz + 0.32); bar.add(hp); // 立てて置いたヘッドホン
    });
    bar.position.set(9.4, Y, -9.8); scene.add(bar); A.prop(bar, openListen); blk(9.05, 9.75, -12.75, -6.85);
    A.sign('試聴コーナー', 9.0, Y + 2.5, -9.8, -Math.PI / 2, 1.1, true);
    [-12, -7.6].forEach(z => A.pendant(8.9, Y + 2.9, z, Y + H3, 0.7));

    // ---- 窓辺のラウンジとレコードプレーヤー ----
    A.rug(-4.4, 11.6, 6.4, 3.4, '#c9a878'); // rug は1Fの床の高さに置かれるので、3Fまで持ち上げる
    const rugM = scene.children[scene.children.length - 1]; rugM.position.y = Y + 0.012;
    A.sofa(-6.4, Y, 12.9, Math.PI, fabric, 2.2); A.sofa(-2.4, Y, 12.9, Math.PI, fabric2, 2.0);
    const rp = new THREE.Group();
    put(rp, box(1.2, 0.4, 0.6), oakD, 0, 0.2, 0); put(rp, box(0.5, 0.08, 0.4), M(0x3a2e24), -0.15, 0.44, 0);
    put(rp, new THREE.CylinderGeometry(0.15, 0.15, 0.012, 32), M(0x141414), -0.15, 0.49, 0);
    put(rp, new THREE.CylinderGeometry(0.05, 0.05, 0.014, 20), M(0xd8b46a), -0.15, 0.495, 0);
    put(rp, box(0.02, 0.012, 0.22), M(0xcfcfcf), 0.02, 0.5, 0.02).rotation.y = 0.5;
    put(rp, box(0.28, 0.32, 0.28), dark, 0.4, 0.56, 0);
    rp.position.set(-4.4, Y, 11.2); G.add(rp); blk(-5.0, -3.8, 10.9, 11.5);
    A.plant(9.0, Y, 13.0); A.plant(-9.1, Y, 13.1, 0.9); A.plant(9.2, Y, -13.3, 0.9);
    [[-6.4, 11.6], [-2.4, 11.6]].forEach(([x, z]) => A.pendant(x, Y + 2.7, z, Y + H3, 0.8));

    // ---- 看板 ----
    A.sign('CDコーナー', 9.0, Y + 2.7, 13.8, Math.PI, 1.6); // 階段を上がって正面
    A.sign('CDコーナー', -1.8, Y + 3.2, 4.6, 0, 1.6, true);
    [-0.7, 0.7].forEach(dx => put(G, new THREE.CylinderGeometry(0.006, 0.006, H3 - 3.3), dark, -1.8 + dx * 1.6, Y + (H3 + 3.3) / 2, 4.6));
    [-1, 1].forEach(s => put(G, new THREE.CylinderGeometry(0.006, 0.006, H3 - 2.6), dark, 9.0, Y + (H3 + 2.6) / 2, -9.8 + s * 0.6));

    // ---- 店員さんとお客さん ----
    A.person({name: 'CDコーナーの店員', staff: true, shirt: 0x2f4a6b, pants: 0x2a2a2a, hair: 0x2a1e16, x: 6.6, y: Y, z: -6.2, path: [[6.6, -6.2], [6.6, 3.4], [4.2, 3.4], [4.2, -12.2], [6.6, -12.2]], speed: 0.5,
      lines: ['いらっしゃいませ。3階はCDコーナーです。窓ぎわの試聴コーナーで、店主のおすすめ盤を選べますよ。', '本を読むときのBGMなら、ジャズや環境音楽の棚がおすすめです。', 'ラックのCDは、1枚ずつ手に取れます。気になる背があったらクリックしてみてください。']});
    A.person({name: '買い物客', shirt: 0xe9dcc0, pants: 0x3a3a46, hair: 0x5a3a22, x: 8.55, y: Y, z: -9.1, ry: Math.PI / 2, lines: ['（ヘッドホンで何か聴いているようだ）', 'このピアノ、静かでいいですね。']});
    A.person({name: '買い物客', shirt: 0x8aa0a8, pants: 0x2f3a44, hair: 0x1e1612, bag: true, x: -7.6, y: Y, z: -4, path: [[-7.6, -11.8], [-7.6, 9.6], [-3.7, 9.6], [-3.7, -11.8]], speed: 0.6, lines: ['昔よく聴いたアルバム、まだあるかな。', 'ジャケットを眺めているだけで楽しいんです。']});

    // ---- まとめて描画を軽くする（見た目は変わらない） ----
    scene.updateMatrixWorld(true);
    const rowSet = new Set(rowsL), jSet = new Set([...jackets.values()].flat()), byMat = new Map(), rowMat = new Map();
    G.traverse(o => { if (!o.isMesh || rowSet.has(o) || jSet.has(o) || Array.isArray(o.material)) return; if (!byMat.has(o.material)) byMat.set(o.material, []); byMat.get(o.material).push(o); });
    for (const [mat, list] of byMat) { if (list.length < 2) continue; scene.add(new THREE.Mesh(A.mergeGeos(list), mat)); list.forEach(m => m.parent.remove(m)); }
    for (const r of rowsL) { if (!rowMat.has(r.material)) rowMat.set(r.material, []); rowMat.get(r.material).push(r); }
    for (const [mat, list] of rowMat) {
      const m = new THREE.Mesh(A.mergeGeos(list), mat);
      m.userData.segs = list[0].userData.segs; m.userData.rowMats = list.map(r => r.matrixWorld.clone());
      scene.add(m); A.rows.push(m); list.forEach(r => r.parent.remove(r));
    }
    for (const [cd, list] of jackets) { const m = new THREE.Mesh(A.mergeGeos(list), list[0].material); m.userData.action = () => A.openPanel(cd); A.props.push(m); scene.add(m); list.forEach(f => f.parent.remove(f)); }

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
