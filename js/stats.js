// ===== 今日のお店（今日の来店者数・よく立ち止まられている棚） =====
// 数えるもの: 「今日このブラウザで初めて来店した」1回と、「棚の前で6秒以上立ち止まって見た」棚のジャンル。
// 名前・位置の記録・端末の情報は送りません。集計は /api/stats（Upstash Redis）。未設定なら何も表示しません。
(() => {
  const K = window.KOMOREBI;
  if (!K || location.protocol === 'file:') return;
  const API = '/api/stats';
  const post = body => fetch(API, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body), keepalive: true}).catch(() => {});
  const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

  K.ready(A => {
    // 集計が使えるか確かめてから動き出す
    fetch(API).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(() => start(A)).catch(() => {});
  });

  function start(A) {
    // 来店（1日1回）
    try { if (localStorage.getItem('komorebi-visit') !== today()) { localStorage.setItem('komorebi-visit', today()); post({type: 'visit'}); } } catch (e) {}

    // 立ち止まった棚: 6秒ほとんど動かず、正面4m以内に本の段が見えていたら、そのジャンルを1回だけ数える
    const rows = []; A.scene.traverse(o => { if (o.isMesh && o.userData.segs && o.userData.segs.length) rows.push(o); });
    const ray = new THREE.Raycaster(), center = new THREE.Vector2(0, 0), counted = new Set();
    let still = 0, last = A.cam.position.clone(), lastYaw = 0;
    setInterval(() => {
      if (document.hidden || counted.size >= 15) return;
      const p = A.cam.position, yaw = A.cam.rotation.y;
      if (p.distanceTo(last) < 0.25 && Math.abs(yaw - lastYaw) < 0.6) still++; else { still = 0; last.copy(p); lastYaw = yaw; }
      if (still < 6) return;
      ray.setFromCamera(center, A.cam); ray.far = 4;
      const h = ray.intersectObjects(rows)[0], g = h && h.object.userData.segs[0].bk && h.object.userData.segs[0].bk.genre;
      if (g && !counted.has(g)) { counted.add(g); post({type: 'stay', genre: g}); }
      still = 0; last.copy(p);
    }, 1000);

    // 右上の「今日のお店」ボタン
    const btn = document.createElement('button');
    btn.className = 'hbtn'; btn.textContent = '今日のお店';
    const hud = document.querySelector('.hud-r'); if (hud) hud.prepend(btn);
    btn.addEventListener('click', () => {
      A.openModal('<h3>今日のお店</h3><p class="lead">読み込み中…</p>');
      fetch(API).then(r => r.json()).then(s => {
        const max = Math.max(1, ...s.shelves.map(x => x.count));
        const rowsHtml = s.shelves.length ? s.shelves.map((x, i) => `<li><span class="no">${i + 1}</span><span class="tt"><b>${A.esc(x.genre)}の棚</b><span style="display:block;height:6px;margin-top:6px;border-radius:3px;background:#c9a878;width:${Math.round(x.count / max * 100)}%"></span><span>${x.count}回 立ち止まられました</span></span><span class="acts">${A.spots[x.genre] ? `<button class="sbtn" data-go="${A.esc(x.genre)}">棚へ行く</button>` : ''}</span></li>`).join('') : '<li><span class="tt">まだ集計がありません。棚の前でゆっくり本を眺めてみてください。</span></li>';
        A.openModal(`<h3>今日のお店</h3><p class="lead">${A.esc(s.date.replace(/^(\d+)-(\d+)-(\d+)$/, (m, y, mo, d) => `${+mo}月${+d}日`))}の来店 <b style="font-size:26px;color:var(--ink)">${s.visitors}</b> 人</p><h3 style="font-size:20px;margin-top:18px">よく立ち止まられている棚</h3><ul class="res">${rowsHtml}</ul><p class="disc">来店はブラウザごとに1日1回、棚は6秒以上立ち止まって眺めたときに数えています。名前や位置は記録していません。1分ごとに更新されます。</p>`);
      }).catch(() => A.openModal('<h3>今日のお店</h3><p class="lead">いまは集計を読み込めませんでした。</p>'));
    });
  }
})();
