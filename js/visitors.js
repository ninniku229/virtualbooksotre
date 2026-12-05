// ===== ほかのお客さんの表示 =====
// 同じ時間にお店にいる人を、店内を歩くお客さんの姿で表示します。
// 送るのは「店内での位置と向き」だけ。名前・チャット・保存はありません。
// 仕組み: Ably（リアルタイム配信サービス）。鍵はVercelの環境変数 ABLY_API_KEY にだけ置き、
// ブラウザには /api/visitors-token が発行する短時間の通行証だけを渡します。
// 鍵が未設定・手元のファイルで開いたとき・通信できないときは、何もせずお店はふつうに動きます。
(() => {
  const CFG = (window.SHOP_CONFIG || {}).visitors || {};
  if (CFG.enabled === false || location.protocol === 'file:') return;
  const TOKEN_URL = '/api/visitors-token';
  // Ablyの新しい料金体系（MAU）のアカウントでは、端末用の @ably/pubsub-device（v3以降）でないと接続できない
  const SDK_URL = 'https://cdn.jsdelivr.net/npm/@ably/pubsub-device@3/dist/cdn/ably.min.js';
  const CHANNEL = 'komorebi:shop';
  const MAX_SHOWN = 30;            // 同時に表示する人数の上限
  const HIDDEN_CLOSE_MS = 3 * 60e3; // タブを裏にして3分で退店扱い

  // ページを開くたびに作る使い捨ての番号（保存しないので、次に来たときは別人扱い）
  const ID = 'v' + Math.random().toString(36).slice(2, 12);
  // 調子を見るとき: URLの最後に ?visitors=debug を付けて開くと、左下に接続の状態が出ます
  const DEBUG = /[?&]visitors=debug/.test(location.search);
  let dbgBox = null;
  const say = msg => {
    console.info('[visitors] ' + msg);
    if (!DEBUG) return;
    if (!dbgBox) { dbgBox = document.createElement('div'); dbgBox.style.cssText = 'position:fixed;left:12px;bottom:60px;z-index:9;max-width:80vw;padding:8px 12px;border-radius:8px;background:rgba(43,33,24,.85);color:#fff;font:13px/1.5 sans-serif;white-space:pre-wrap'; document.body.appendChild(dbgBox); }
    dbgBox.textContent = (dbgBox.textContent ? dbgBox.textContent + '\n' : '') + new Date().toLocaleTimeString() + ' ' + msg;
  };
  say('準備中');
  const getToken = () => fetch(TOKEN_URL + '?id=' + ID, {cache: 'no-store'}).then(r => { if (!r.ok) throw new Error('token ' + r.status); return r.json(); });
  const loadSDK = () => window.AblyPubSub ? Promise.resolve() : new Promise((ok, ng) => { const s = document.createElement('script'); s.src = SDK_URL; s.onload = ok; s.onerror = ng; document.head.appendChild(s); });
  const waitShop = () => new Promise(ok => { const t = () => window.SHOP3D ? ok(window.SHOP3D) : setTimeout(t, 200); t(); });

  // 鍵が設定されているか先に確かめてから、配信サービスのプログラムを読み込む
  getToken().then(first => loadSDK().then(waitShop).then(S => start(S, first))).catch(e => say('停止中: ' + (e && e.message || e)));

  function start(S, first) {
    const THREE = window.THREE;
    const M = c => new THREE.MeshLambertMaterial({color: c});
    const COATS = [0x6b8fb0, 0xc77d5a, 0x7a9a6a, 0xb98bb0, 0xd0a64a, 0x5f8a8a, 0xa0685a, 0x8a7ab8];
    const HAIRS = [0x3a2a20, 0x5a4030, 0x2a2a2a, 0x8a6a4a];
    const skin = M(0xefd3b8), pants = M(0x4a4a52);
    const legG = new THREE.BoxGeometry(0.12, 0.78, 0.14), armG = new THREE.BoxGeometry(0.09, 0.56, 0.1), handG = new THREE.SphereGeometry(0.05, 8, 6);
    const bodyG = new THREE.CylinderGeometry(0.18, 0.22, 0.62, 14), headG = new THREE.SphereGeometry(0.13, 16, 12), hairG = new THREE.SphereGeometry(0.138, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
    const put = (p, g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };

    // 1人ぶんの姿（顔や名前はなし。服の色は通行証ごとにランダム）
    function figure(id) {
      const h = hash(id), coat = M(COATS[h % COATS.length]), g = new THREE.Group();
      const legs = [-1, 1].map(s => { const l = new THREE.Group(); put(l, legG, pants, 0, -0.39, 0); l.position.set(s * 0.09, 0.8, 0); g.add(l); return l; });
      put(g, bodyG, coat, 0, 1.1, 0);
      const arms = [-1, 1].map(s => { const a = new THREE.Group(); put(a, armG, coat, 0, -0.27, 0); put(a, handG, skin, 0, -0.57, 0); a.position.set(s * 0.26, 1.38, 0); g.add(a); return a; });
      put(g, headG, skin, 0, 1.56, 0);
      put(g, hairG, M(HAIRS[(h >> 4) % HAIRS.length]), 0, 1.575, -0.012);
      g.visible = false; S.scene.add(g);
      return {g, legs, arms, ph: (h % 60) / 10, tgt: null, at: 0};
    }

    const people = new Map(); // clientId -> 姿
    const me = ID;
    const ensure = id => { if (id === me) return null; let p = people.get(id); if (!p && people.size < MAX_SHOWN) { p = figure(id); people.set(id, p); } return p; };
    const drop = id => { const p = people.get(id); if (!p) return; S.scene.remove(p.g); people.delete(id); };
    const place = (id, d) => {
      const p = ensure(id); if (!p || !d || typeof d.x !== 'number') return;
      p.tgt = {x: +d.x, y: +d.y || 0, z: +d.z, r: +d.r || 0}; p.at = performance.now();
      if (!p.placed) { p.g.position.set(p.tgt.x, p.tgt.y, p.tgt.z); p.g.rotation.y = p.tgt.r + Math.PI; p.placed = true; }
    };

    // 右上の「店内 ◯人」
    const chip = document.createElement('span');
    chip.className = 'hbtn'; chip.style.cssText = 'display:none;align-items:center;cursor:default';
    chip.setAttribute('aria-live', 'polite'); chip.title = 'いまお店にいる人数（あなたを含む）';
    const hud = document.querySelector('.hud-r'); if (hud) hud.prepend(chip);
    const count = () => { const n = people.size + 1; chip.textContent = '店内 ' + n + '人'; chip.style.display = 'inline-flex'; };

    let firstToken = first;
    say('通行証OK・配信プログラムを読み込みました');
    const ably = window.AblyPubSub.createClient({
      authCallback: (_, cb) => { const t = firstToken; firstToken = null; (t ? Promise.resolve(t) : getToken()).then(r => cb(null, r), e => cb(String(e), null)); },
      clientId: ID, echoMessages: false,
    });
    const ch = ably.channels.get(CHANNEL);

    // 自分の位置を送る（動いたときだけ。人が多いときは間隔を広げる）
    let sent = null, lastSend = 0, ready = false;
    const mine = () => ({x: Math.round(S.cam.position.x * 100) / 100, y: Math.round(S.ground * 100) / 100, z: Math.round(S.cam.position.z * 100) / 100, r: Math.round(S.yaw * 100) / 100});
    const send = force => {
      if (!ready || document.hidden) return;
      const now = performance.now(), gap = people.size > 12 ? 700 : 330;
      if (!force && now - lastSend < gap) return;
      const d = mine();
      if (!force && sent && Math.abs(d.x - sent.x) < 0.05 && Math.abs(d.z - sent.z) < 0.05 && Math.abs(d.y - sent.y) < 0.05 && Math.abs(d.r - sent.r) < 0.15) return;
      sent = d; lastSend = now; ch.publish('p', d).catch(() => {});
    };

    ch.subscribe('p', m => place(m.clientId, m.data));

    // ---- 本を指さして共有: 手に取った本が、近くのお客さんの頭の上に光るカードで見える ----
    // 送るのは店内にある本のタイトルだけ。受け取った側も、店内にある本と一致したときだけ表示する。
    const SHARE_NEAR = 12, SHARE_MS = 15000;
    const cards = []; let lastShare = 0, toastEl = null, toastT = 0;
    const KO = window.KOMOREBI;
    const findBook = t => KO && KO.api && KO.api.ALL.find(b => b.t === t);
    if (KO) KO.panelHooks.push(b => {
      if (!ready || !b || !findBook(b.t)) return;
      const now = performance.now(); if (now - lastShare < 2000) return; lastShare = now;
      ch.publish('b', {t: b.t}).catch(() => {});
    });
    const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 8, 64, 64, 64); gr.addColorStop(0, 'rgba(255,230,150,0.95)'); gr.addColorStop(1, 'rgba(255,230,150,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
    const toast = text => {
      if (!toastEl) { toastEl = document.createElement('div'); toastEl.setAttribute('aria-live', 'polite'); toastEl.style.cssText = 'position:fixed;left:50%;top:76px;transform:translateX(-50%);max-width:calc(100% - 24px);padding:8px 16px;border-radius:999px;background:rgba(251,247,240,.96);border:1px solid #dccab0;color:#2b2118;font:13px/1.5 "Zen Kaku Gothic New",sans-serif;box-shadow:0 6px 20px rgba(60,40,20,.12);z-index:2;pointer-events:none;transition:opacity .4s'; document.body.appendChild(toastEl); }
      toastEl.textContent = text; toastEl.style.opacity = '1'; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.style.opacity = '0'; }, 4000);
    };
    const dropCard = c => { S.scene.remove(c.g); const pr = KO.api.props; for (const m of [c.card, c.glow]) { const i = pr.indexOf(m); if (i >= 0) pr.splice(i, 1); } c.mat.map.dispose(); c.mat.dispose(); };
    ch.subscribe('b', m => {
      const p = people.get(m.clientId), b = m.data && findBook(String(m.data.t || ''));
      if (!p || !p.placed || !b || !KO.api) return;
      const o = p.g.position, near = Math.hypot(o.x - S.cam.position.x, o.z - S.cam.position.z);
      if (near > SHARE_NEAR || Math.abs(o.y - S.ground) > 1) return;
      for (let i = cards.length - 1; i >= 0; i--) if (cards[i].p === p) { dropCard(cards[i]); cards.splice(i, 1); }
      const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(KO.api.coverCanvas(b, b.col)), transparent: true});
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.05), new THREE.MeshBasicMaterial({map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
      const card = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.42), mat); card.position.z = 0.01;
      g.add(glow, card); S.scene.add(g);
      KO.api.prop(g, () => KO.api.openPanel(b));
      cards.push({id: m.clientId, p, g, card, glow, mat, until: performance.now() + SHARE_MS});
      if (near < 7) toast('近くのお客さんが『' + b.t + '』を手に取りました（光る本をタップで見られます）');
    });
    S.onFrame.push(() => {
      const now = performance.now();
      for (let i = cards.length - 1; i >= 0; i--) {
        const c = cards[i];
        if (now > c.until || people.get(c.id) !== c.p) { dropCard(c); cards.splice(i, 1); continue; }
        const o = c.p.g.position; c.g.position.set(o.x, o.y + 2.2 + Math.sin(now / 400) * 0.04, o.z); c.g.quaternion.copy(S.cam.quaternion);
        const left = (c.until - now) / 1000; c.glow.material.opacity = Math.min(1, left) * (0.75 + Math.sin(now / 250) * 0.25); c.mat.opacity = Math.min(1, left);
      }
    });
    ch.presence.subscribe('enter', m => { ensure(m.clientId); place(m.clientId, m.data); count(); setTimeout(() => send(true), 300 + Math.random() * 1200); });
    ch.presence.subscribe('leave', m => { drop(m.clientId); count(); });

    const join = () => {
      ch.presence.enter(mine()).then(() => ch.presence.get()).then(list => {
        for (const m of list) if (m.clientId !== me) { ensure(m.clientId); place(m.clientId, m.data); }
        ready = true; count(); send(true); say('入店しました（ほかに ' + people.size + '人）');
      }).catch(e => say('入店できませんでした: ' + (e && e.message)));
    };
    ably.connection.on('connected', () => { say('Ablyにつながりました'); join(); });
    ably.connection.on('suspended', st => say('つながりにくい状態です: ' + (st && st.reason && st.reason.message)));
    ably.connection.on('disconnected', st => { ready = false; say('切断: ' + (st && st.reason ? st.reason.code + ' ' + st.reason.message : '理由不明')); });
    ably.connection.on('connecting', () => say('Ablyに接続中…'));
    ably.connection.on('closed', () => { ready = false; for (const id of [...people.keys()]) drop(id); count(); });
    ably.connection.on('failed', st => { say('接続できませんでした: ' + (st && st.reason && st.reason.message)); ready = false; for (const id of [...people.keys()]) drop(id); chip.remove(); });

    // タブを裏にしたらしばらくして退店、戻ったら再入店
    let hideT = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) hideT = setTimeout(() => ably.close(), HIDDEN_CLOSE_MS);
      else { clearTimeout(hideT); if (ably.connection.state === 'closed') ably.connect(); else send(true); }
    });
    addEventListener('pagehide', () => { try { ably.close(); } catch (e) {} });

    // 毎フレーム: 自分の位置を送る＋ほかの人をなめらかに動かす
    S.onFrame.push(dt => {
      send(false);
      for (const p of people.values()) {
        if (!p.placed) continue;
        const o = p.g.position, k = Math.min(1, dt * 7), dx = p.tgt.x - o.x, dz = p.tgt.z - o.z;
        if (Math.hypot(dx, dz) > 6) o.set(p.tgt.x, p.tgt.y, p.tgt.z); // ワープ（フロア移動など）
        else { o.x += dx * k; o.z += dz * k; o.y += (p.tgt.y - o.y) * k; }
        let dr = p.tgt.r + Math.PI - p.g.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); p.g.rotation.y += dr * k;
        const walking = Math.hypot(dx, dz) > 0.04;
        p.ph += walking ? dt * 7 : 0;
        const s = walking ? Math.sin(p.ph) * 0.5 : 0;
        // 自分とほぼ重なる人（入口に同時に来たときなど）は、視界をふさがないよう見えなくする
        p.g.visible = Math.hypot(o.x - S.cam.position.x, o.z - S.cam.position.z) > 0.7 || Math.abs(o.y - S.ground) > 1;
        p.legs[0].rotation.x = s; p.legs[1].rotation.x = -s; p.arms[0].rotation.x = -s * 0.8; p.arms[1].rotation.x = s * 0.8;
      }
    });
  }
})();
