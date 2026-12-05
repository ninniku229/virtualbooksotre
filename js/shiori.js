// ===== しおり（棚に一言メモをはさむ） =====
// 棚の前で右上の「しおり」を押すと、向いている棚に一言（60文字まで）のしおりをはさめます。
// はさまれたしおりは、次に来たお客さんが棚の前で見つけて読めます。名前は出ません。
// 保存は /api/shiori（Upstash Redis）。無料枠を超えないよう、枚数や回数の上限はサーバー側で決めています。
// 使えない（未設定・その日の上限・手元のファイルで開いた）ときは、ボタンを出さずに何もしません。
(() => {
  const K = window.KOMOREBI;
  if (!K || location.protocol === 'file:') return;
  const API = '/api/shiori';
  const MINE = 'komorebi-shiori-mine', HIDE = 'komorebi-shiori-hide';
  const load = k => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { return []; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const ERR = {
    empty: 'ひとこと書いてから、はさんでください。', long: '60文字までにしてください。', char: '使えない記号が入っています。',
    link: 'URLやSNSのIDは書けません。', number: '電話番号のような長い数字は書けません。', word: 'しおりに書けない言葉が入っています。',
    wait: '少し時間をおいてから、もう一度どうぞ。', person: 'しおりは1日3枚までです。また明日どうぞ。',
    full: '今日はお店のしおりがいっぱいになりました。また明日どうぞ。', rest: '今日はしおりの受付をお休みしています。',
  };

  K.ready(A => {
    fetch(API).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(d => start(A, d.notes || [])).catch(() => {});
  });

  function start(A, notes) {
    const THREE = A.THREE;
    const ago = t => { const m = Math.floor((Date.now() - t) / 60e3); return m < 60 ? (m < 2 ? 'たった今' : m + '分前') : m < 1440 ? Math.floor(m / 60) + '時間前' : Math.floor(m / 1440) + '日前'; };

    // 棚（本の段）。まっすぐ前を見たときに、どの棚のどこを向いているかを調べる
    const rows = []; A.scene.traverse(o => { if (o.isMesh && o.userData.segs && o.userData.segs.length) rows.push(o); });
    const ray = new THREE.Raycaster(), center = new THREE.Vector2(0, 0);
    function facing() {
      ray.setFromCamera(center, A.cam); ray.far = 3.2;
      const h = ray.intersectObjects(rows)[0]; if (!h || !h.face) return null;
      const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
      const s = h.object.userData.segs[0], genre = s && s.bk && s.bk.genre || '';
      return {x: h.point.x, y: h.point.y, z: h.point.z, ry: Math.atan2(n.x, n.z), shelf: genre};
    }
    // しおりの場所に今も棚があるか（店の模様替えで棚が動いたら、そのしおりは店内には出さない）
    const shelfAt = n => { ray.set(new THREE.Vector3(n.x + Math.sin(n.ry) * 0.3, n.y, n.z + Math.cos(n.ry) * 0.3), new THREE.Vector3(-Math.sin(n.ry), 0, -Math.cos(n.ry))); ray.far = 0.6; return ray.intersectObjects(rows).length > 0; };

    // しおりの見た目: 棚のふちに差しこんだ小さな和紙のカードと、赤いひも
    const cardTex = A.tex(A.canvas(128, 192, (g, w, h) => {
      g.fillStyle = '#fffaf0'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a878'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = '#b5482f'; g.beginPath(); g.arc(w / 2, 30, 9, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#5a7a4a'; g.beginPath(); g.ellipse(w / 2, 150, 20, 11, -0.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#2b2118'; g.font = '700 34px "Shippori Mincho",serif'; g.textAlign = 'center';
      ['し', 'お', 'り'].forEach((c, i) => g.fillText(c, w / 2, 70 + i * 30));
    }));
    const cardGeo = new THREE.PlaneGeometry(0.13, 0.19), cardMat = new THREE.MeshBasicMaterial({map: cardTex, side: THREE.DoubleSide});
    const ribGeo = new THREE.BoxGeometry(0.014, 0.2, 0.004), ribMat = new THREE.MeshLambertMaterial({color: 0xb5482f});
    const shown = new Map();
    function place(n) {
      if (shown.has(n.id) || !shelfAt(n)) return;
      const g = new THREE.Group();
      g.position.set(n.x + Math.sin(n.ry) * 0.012, n.y, n.z + Math.cos(n.ry) * 0.012); g.rotation.y = n.ry;
      const c = new THREE.Mesh(cardGeo, cardMat); c.position.y = 0.05; c.rotation.z = ((parseInt(n.id.slice(-2), 36) || 0) % 9 - 4) * 0.03; g.add(c);
      const r = new THREE.Mesh(ribGeo, ribMat); r.position.set(0, -0.1, 0.004); g.add(r);
      A.scene.add(g); A.prop(g, () => read(n)); shown.set(n.id, g);
    }
    function unplace(id) { const g = shown.get(id); if (!g) return; A.scene.remove(g); g.traverse(m => { const i = A.props.indexOf(m); if (i >= 0) A.props.splice(i, 1); }); shown.delete(id); }

    // 自分が置いたしおりは、店の一覧に載るまで（最大10分）手元でも覚えておく
    const hidden = new Set(load(HIDE));
    let mine = load(MINE).filter(n => Date.now() - n.at < 864e5);
    const all = () => { const m = new Map(); [...mine, ...notes].forEach(n => m.set(n.id, n)); return [...m.values()].filter(n => !hidden.has(n.id)).sort((a, b) => b.at - a.at); };
    all().forEach(place);

    function read(n) {
      A.openModal(`<h3>棚にはさまれていたしおり</h3><p class="lead">${n.shelf ? A.esc(n.shelf) + 'の棚 ・ ' : ''}${ago(n.at)}</p>
        <p style="margin:6px 0 4px;padding:18px 20px;background:#fffaf0;border:1px solid #ece2d2;border-left:4px solid #b5482f;border-radius:10px;font:500 19px/1.8 'Shippori Mincho',serif;white-space:pre-wrap">${A.esc(n.text)}</p>
        <div class="acts" style="margin-top:14px"><button class="sbtn dark" data-sh-close>とじる</button>${mine.some(m => m.id === n.id) ? '' : '<button class="sbtn" data-sh-report>よくない内容なので隠す</button>'}</div>
        <p class="disc">しおりは、ほかのお客さんが名前を出さずに書いたものです。30日たつと消えます。</p>`);
      const body = A.$('mbody');
      body.querySelector('[data-sh-close]').onclick = A.closeModal;
      const rp = body.querySelector('[data-sh-report]');
      if (rp) rp.onclick = () => {
        hidden.add(n.id); save(HIDE, [...hidden].slice(-200)); unplace(n.id);
        fetch(API, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({type: 'report', id: n.id})}).catch(() => {});
        A.openModal('<h3>しおりを隠しました</h3><p class="lead">お知らせありがとうございます。あなたの画面からは消しました。何人かから届くと、お店からも見えなくなります。</p>');
      };
    }

    function open() {
      const f = facing(), list = all();
      const form = f ? `<p class="lead">${f.shelf ? `いま向いている<b>${A.esc(f.shelf)}</b>の棚に` : 'いま向いている棚に'}、次に来た人へのひとことをはさめます。</p>
        <input id="sh-t" maxlength="60" placeholder="例: 雨の日はこの棚の短編がおすすめ" autocomplete="off" enterkeyhint="done">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:8px"><span id="sh-n" style="font-size:13px;color:var(--dim)">0 / 60</span><button class="sbtn dark" id="sh-go">この棚にはさむ</button></div>
        <p id="sh-e" role="alert" style="margin:8px 0 0;color:#9a3a2a;font-size:14px"></p>`
        : '<p class="lead">しおりをはさむには、棚の近くまで行って、真ん中の印を棚に向けてから、もう一度このボタンを押してください。</p>';
      const items = list.slice(0, 20).map(n => `<li><span class="sw" style="background:#fffaf0;border-top:4px solid #b5482f"></span><span class="tt"><b style="font-weight:500">${A.esc(n.text)}</b><span>${n.shelf ? A.esc(n.shelf) + 'の棚 ・ ' : ''}${ago(n.at)}</span></span><span class="acts">${A.spots[n.shelf] ? `<button class="sbtn" data-go="${A.esc(n.shelf)}">棚へ行く</button>` : ''}</span></li>`).join('');
      A.openModal(`<h3>しおり</h3>${form}<h3 style="font-size:20px;margin-top:20px">最近はさまれたしおり</h3><ul class="res">${items || '<li><span class="tt">まだしおりはありません。最初の1枚をはさんでみませんか。</span></li>'}</ul>
        <p class="disc">名前は出ません。1人1日3枚まで、30日たつと消えます。URL・連絡先・人を傷つける言葉は書けません。ほかの人のしおりは、お店に届くまで少し時間がかかります。</p>`);
      if (!f) return;
      const t = A.$('sh-t'), go = A.$('sh-go'), e = A.$('sh-e'), cnt = A.$('sh-n');
      t.focus();
      t.addEventListener('input', () => { cnt.textContent = [...t.value].length + ' / 60'; e.textContent = ''; });
      t.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.isComposing) go.click(); });
      go.onclick = () => {
        const text = t.value.trim(); if (!text) { e.textContent = ERR.empty; return; }
        go.disabled = true; go.textContent = 'はさんでいます…';
        fetch(API, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({...f, text})})
          .then(r => r.json().catch(() => ({})).then(j => ({ok: r.ok, j})))
          .then(({ok, j}) => {
            if (!ok || !j.note) { e.textContent = ERR[j.error] || 'いまはしおりをはさめませんでした。'; go.disabled = false; go.textContent = 'この棚にはさむ'; return; }
            mine = [j.note, ...mine].slice(0, 10); save(MINE, mine); place(j.note);
            A.openModal(`<h3>しおりをはさみました</h3><p class="lead">${f.shelf ? A.esc(f.shelf) + 'の棚に' : '棚に'}はさみました。次に来た人が見つけてくれるはずです。</p><p style="padding:14px 18px;background:#fffaf0;border-left:4px solid #b5482f;border-radius:10px;font:500 18px/1.8 'Shippori Mincho',serif">${A.esc(j.note.text)}</p>`);
          })
          .catch(() => { e.textContent = 'いまはしおりをはさめませんでした。'; go.disabled = false; go.textContent = 'この棚にはさむ'; });
      };
    }

    // スマホでは右上のボタンが増えて店名と重なるので、店名の下に折り返して並べる
    const css = document.createElement('style');
    css.textContent = '@media(max-width:600px){.hud-r{top:90px;left:12px;right:12px;flex-wrap:wrap;justify-content:flex-end}.hud-r .hbtn{min-height:40px;padding:0 12px;font-size:13px}}';
    document.head.appendChild(css);
    const btn = document.createElement('button');
    btn.className = 'hbtn'; btn.textContent = 'しおり'; btn.title = '棚にひとことメモをはさむ・読む';
    const hud = document.querySelector('.hud-r'); if (hud) hud.prepend(btn);
    btn.addEventListener('click', open);
  }
})();
