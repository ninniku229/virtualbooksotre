// イントロ選曲（music.html）
// 曲名もアーティスト名も伏せたまま、試聴の最初の数秒だけで「好き / いまいち / すごく好き」を振り分ける。
// 振り分けた直後に正体（ジャケット・曲名・アーティスト）を見せ、15曲でおすすめの曲を出す。
// 曲はジャンルもアーティストも完全ランダムに出す（好みはおすすめにだけ使う）。
// 曲の情報は自サイトの中継 /api/songs（iTunes Search API を呼んで結果をCDNに1日おぼえる）から取る。
// 中継に届かないときだけ、ブラウザから iTunes を直接呼ぶ（JSONP）。ライブラリなし。
// Appleの規約: 試聴はストリーミングのみ（保存・キャッシュしない）、試聴の近くにストアへのリンク、「provided courtesy of iTunes」を表示。
// 振り分けの記録（曲のID・判定・ジャンル・アーティスト名だけ）はこの端末の localStorage にだけ保存する。
(async () => {
'use strict';
const GOAL = 15;            // 15曲でおすすめを出す（あとから10曲ずつ追加できる）
const MIN_SEE = 5;          // 5曲振り分けたら途中でもおすすめを見られる
const LISTEN = 10;          // 1曲あたり聴ける秒数（試聴の頭から）
const SAVE_KEY = 'intro-swipe';
const API = 'https://itunes.apple.com/search';
const COURTESY = 'provided courtesy of iTunes';
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[\s　.,'’!?・]/g, '');
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---- 種リスト（data/music-seeds.json。/api/songs も同じファイルで受け付けるアーティストを決めている） ----
let lastErr = '';
const SEEDS = ((await fetch('data/music-seeds.json').then(r => r.json()).catch(e => { lastErr = 'seeds ' + e; return []; })) || [])
  .filter(s => s && s.genre && Array.isArray(s.artists) && s.artists.length);
const GENRE = new Map(SEEDS.map(s => [s.genre, s]));
const ARTIST_GENRE = new Map(); for (const s of SEEDS) for (const a of s.artists) ARTIST_GENRE.set(a, s.genre);

// ---- iTunes Search API（JSONP）。約20回/分の上限があるので、1分に16回までに抑える ----
const calls = [];
let cbn = 0;
const canCall = () => calls.filter(t => Date.now() - t < 60000).length < 16;
async function slot() {
  for (;;) {
    const now = Date.now(); while (calls.length && now - calls[0] > 60000) calls.shift();
    if (calls.length < 16) { calls.push(now); return; }
    await new Promise(r => setTimeout(r, 60000 - (now - calls[0]) + 50));
  }
}
async function jsonp(params) {
  await slot();
  return new Promise((resolve, reject) => {
    const name = '__intro_cb' + (++cbn), sc = document.createElement('script');
    let done = false;
    const fin = (err, data) => { if (done) return; done = true; delete window[name]; sc.remove(); clearTimeout(timer); err ? reject(err) : resolve(data); };
    const timer = setTimeout(() => fin(new Error('timeout')), 12000);
    window[name] = data => fin(null, data);
    sc.onerror = () => fin(new Error('network'));
    sc.src = API + '?' + new URLSearchParams({...params, callback: name});
    document.head.appendChild(sc);
  });
}

// ---- アーティストごとの曲（ページを開いている間だけメモリに持つ） ----
const POOLS = new Map();   // seed artist -> {st:'loading'|'ok'|'fail', tracks:[], p:Promise}
const TRACKS = new Map();  // trackId -> track
// 1組分の曲を取る: まず自サイトの中継、だめならiTunesを直接（JSONP）
let relayDead = false; // 中継そのものに届かない（通信エラー）ときは、以後は直接だけにする
async function search(artist) {
  if (!relayDead) try {
    const r = await fetch('api/songs?artist=' + encodeURIComponent(artist));
    const j = await r.json().catch(() => null);
    if (r.ok && j && Array.isArray(j.results)) return j.results;
    lastErr = 'relay ' + r.status + (j && j.error ? ' ' + j.error : '');
  } catch (e) { lastErr = 'relay ' + (e && e.message || e); relayDead = true; }
  try { const d = await jsonp({term: artist, country: 'JP', lang: 'ja_jp', media: 'music', entity: 'song', attribute: 'artistTerm', limit: 50}); return (d && d.results) || []; }
  catch (e) { lastErr += ' / itunes ' + (e && e.message || e); throw e; }
}
function ensurePool(artist) {
  let p = POOLS.get(artist);
  if (p) return p.p;
  p = {st: 'loading', tracks: []}; POOLS.set(artist, p);
  p.p = search(artist)
    .then(results => {
      const rows = results.filter(r => r && r.kind === 'song' && r.previewUrl && r.trackId && r.trackViewUrl);
      // 同じ名前の別人や、名前が少し入っているだけの曲を外す: いちばん多く出てくるアーティスト（名前が合えばそれを優先）の曲だけ使う
      const want = norm(artist), cnt = new Map();
      for (const r of rows) { const an = norm(r.artistName), hit = an && (an.includes(want) || want.includes(an)); const k = r.artistId || an; cnt.set(k, (cnt.get(k) || 0) + 1 + (hit ? 1000 : 0)); }
      const best = [...cnt].sort((a, b) => b[1] - a[1])[0];
      const names = new Set(), out = [];
      for (const r of rows) {
        if (!best || (r.artistId || norm(r.artistName)) !== best[0]) continue;
        const tn = norm(String(r.trackName).replace(/\s*[(\[（［].*?[)\]）］]\s*/g, '').replace(/\s+-\s+.*$/, ''));
        if (names.has(tn)) continue; names.add(tn); // ライブ版・リマスターなど同じ曲の別版は1つだけ
        const t = {
          id: String(r.trackId), t: r.trackName, a: r.artistName, seed: artist, genre: ARTIST_GENRE.get(artist),
          art: String(r.artworkUrl100 || '').replace(/\/\d+x\d+(bb)?\.(jpg|png)$/, '/600x600bb.jpg'),
          prev: r.previewUrl, url: r.trackViewUrl, year: String(r.releaseDate || '').slice(0, 4), album: r.collectionName || '',
        };
        out.push(t); TRACKS.set(t.id, t);
        if (out.length >= 25) break;
      }
      if (!out.length) lastErr = `${artist}: 曲なし（${results.length}件中）`;
      p.tracks = shuffle(out); p.st = out.length ? 'ok' : 'fail';
    })
    .catch(() => { p.st = 'fail'; POOLS.delete(artist); netFails++; });
  return p.p;
}
let netFails = 0;

// ---- 好みの記録 ----
const W = {like: 1, super: 2, nope: -0.7};
let hist = [];  // [{id, v, a: seed artist, g: genre}]
let goal = GOAL;
const genresOn = new Set(SEEDS.map(s => s.genre)); // ジャンルは選ばない（全部から完全ランダム）
try {
  const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
  if (s && Array.isArray(s.hist)) { hist = s.hist.filter(h => h && h.id && W[h.v] != null && GENRE.has(h.g)); goal = Math.max(GOAL, s.goal || GOAL); }
} catch (e) {}
const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify({hist, goal})); } catch (e) {} };
const seen = () => new Set(hist.map(h => h.id));

function model() {
  const pos = {}, neg = {}, art = {}; let likes = 0;
  for (const s of SEEDS) { pos[s.genre] = 0; neg[s.genre] = 0; }
  for (const h of hist) {
    const w = W[h.v];
    if (w > 0) { pos[h.g] += w; likes++; } else neg[h.g] += 1;
    art[h.a] = (art[h.a] || 0) + w;
  }
  const pref = {}, spread = {};
  for (const s of SEEDS) { const a = 1 + pos[s.genre], c = 1 + neg[s.genre]; pref[s.genre] = a / (a + c); spread[s.genre] = Math.sqrt(a * c / ((a + c) ** 2 * (a + c + 1))); }
  return {pos, neg, art, pref, spread, likes};
}

// 次に聴かせる曲: ジャンルもアーティストも完全ランダム（直前の3組と同じアーティストは避ける）。
// ただ問い合わせ回数を抑えるため、半分くらいは、もう曲を取ってきてあるアーティストからランダムに選ぶ
async function pickNext(skip = new Set()) {
  for (let tries = 0; tries < 10; tries++) {
    const S = seen(), recentA = hist.slice(-3).map(h => h.a).concat([...skip].map(id => (TRACKS.get(id) || {}).seed));
    const ok = a => { const p = POOLS.get(a); return !(p && p.st === 'fail') && !recentA.includes(a); };
    const all = SEEDS.flatMap(g => g.artists).filter(ok);
    const loaded = all.filter(a => { const p = POOLS.get(a); return p && p.st === 'ok'; });
    if (!all.length) return null;
    const useLoaded = loaded.length >= 4 && (Math.random() < 0.5 || !canCall());
    const g = SEEDS[Math.floor(Math.random() * SEEDS.length)].artists.filter(ok); // まずジャンルを均等に選び、その中のアーティストを選ぶ
    const pool = useLoaded ? loaded : g.length ? g : all;
    const artist = pool[Math.floor(Math.random() * pool.length)];
    await ensurePool(artist);
    const p = POOLS.get(artist);
    if (!p || p.st !== 'ok') { if (netFails >= 3) return null; continue; }
    const t = p.tracks.find(x => !S.has(x.id) && !skip.has(x.id));
    if (t) return t;
    p.st = 'fail'; // このアーティストの曲は聴き切った
  }
  return null;
}

// おすすめ: まだ聴いていない曲から、ジャンルとアーティストの好みで選ぶ
async function recommend(k = 8) {
  const M = model(), S = seen();
  // 好きなジャンルの、まだ曲を取ってきていないアーティストを少しだけ足して候補を広げる
  const topG = Object.keys(M.pos).filter(g => M.pos[g] > 0).sort((a, b) => M.pref[b] - M.pref[a]).slice(0, 2);
  const more = []; for (const g of topG) for (const a of shuffle(GENRE.get(g).artists.slice())) if (!POOLS.has(a)) { more.push(a); break; }
  await Promise.all(more.map(ensurePool));
  const scored = [];
  for (const t of TRACKS.values()) {
    if (S.has(t.id) || (M.art[t.seed] || 0) < 0 || !genresOn.has(t.genre)) continue;
    const s = M.pref[t.genre] * 1.5 + Math.max(0, M.art[t.seed] || 0) * 0.45 + Math.random() * 0.25;
    scored.push([s, t]);
  }
  scored.sort((x, y) => y[0] - x[0]);
  const out = [], perA = {}, perG = {};
  for (const [, t] of scored) {
    if ((perA[t.seed] || 0) >= 2 || (perG[t.genre] || 0) >= 3) continue;
    perA[t.seed] = (perA[t.seed] || 0) + 1; perG[t.genre] = (perG[t.genre] || 0) + 1;
    const why = (M.art[t.seed] || 0) > 0 ? `${t.a}の曲が好きなあなたに` : M.pos[t.genre] > 0 ? `${t.genre}が好きなあなたに` : `${t.genre}からひとつ`;
    out.push({t, why});
    if (out.length >= k) break;
  }
  return out;
}

// ---- 音 ----
const au = new Audio(); au.preload = 'auto';
let playing = null; // 今鳴っている曲のid
// スマホは最初のタップの中で一度音を鳴らさないと、あとから再生できない。無音のWAVでロックを外す
const SILENT = (() => { // 0.05秒の無音（8kHz・8bit・モノラル）
  const n = 400, b = new Uint8Array(44 + n), d = new DataView(b.buffer), w = (o, s) => [...s].forEach((c, i) => b[o + i] = c.charCodeAt(0));
  w(0, 'RIFF'); d.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
  d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); w(36, 'data'); d.setUint32(40, n, true); b.fill(128, 44);
  return 'data:audio/wav;base64,' + btoa(String.fromCharCode(...b));
})();
function unlock() { try { au.src = SILENT; const p = au.play(); if (p) p.catch(() => {}); } catch (e) {} }
function play(t, limit = LISTEN) {
  if (!t) return;
  playing = t.id; au.dataset.limit = limit;
  if (au.src !== t.prev) au.src = t.prev;
  au.currentTime = 0; au.volume = 1;
  const p = au.play(); if (p) p.catch(() => { playing = null; syncPlay(); });
  syncPlay();
}
function stop() { au.pause(); playing = null; syncPlay(); }
au.addEventListener('timeupdate', () => {
  const lim = +au.dataset.limit || LISTEN, x = au.currentTime;
  if (x >= lim) { au.pause(); playing = null; syncPlay(true); return; }
  if (lim - x < 1) au.volume = Math.max(0, lim - x); // 最後の1秒で小さくする（iPhoneは音量を変えられないのでそのまま止まる）
  syncPlay();
});
au.addEventListener('ended', () => { playing = null; syncPlay(true); });
au.addEventListener('error', () => { if (au.src !== SILENT && playing) { playing = null; syncPlay(); } });
function syncPlay(ended) {
  document.querySelectorAll('[data-play]').forEach(b => {
    const on = playing === b.dataset.play && !au.paused;
    b.classList.toggle('on', on);
    b.setAttribute('aria-label', on ? '止める' : 'もう一度聴く');
    const ring = b.querySelector('.ring i');
    if (ring) { const lim = +au.dataset.limit || LISTEN; ring.style.setProperty('--p', on ? Math.min(1, au.currentTime / lim) : ended && b.dataset.play === (cur && cur.id) ? 1 : 0); }
  });
  const disc = document.querySelector('.cardx:not(.back) .disc'); if (disc) disc.classList.toggle('spin', !!playing && !au.paused && cur && playing === cur.id);
}

// ---- カード ----
const stack = $('stack');
let cur = null, nxt = null, nxtP = null;
const badge = (t, label = 'Apple Musicで聴く') => `<a class="am" href="${esc(t.url)}" target="_blank" rel="noopener">${label} ›</a>`;
function cardHTML(t) {
  const g = GENRE.get(t.genre) || {};
  return `<div class="cv" style="--c:${esc(g.color || '#6e5c48')}">
      <div class="disc"><span class="lab">？</span></div>
      <button class="playb" data-play="${esc(t.id)}" aria-label="もう一度聴く"><span class="ring"><i></i></span><span class="ic"></span></button>
    </div>
    <div class="info">
      <h2>この曲、どう？</h2>
      <div class="au">曲名とアーティストは振り分けたあとに出ます</div>
      <span class="tag">${esc(t.genre)}</span>
      <div class="meta"><span class="cr">${COURTESY}</span>${badge(t, 'Apple Musicで見る')}</div>
    </div>
    <div class="stamp like">好き</div><div class="stamp nope">いまいち</div><div class="stamp super">すごく好き</div>`;
}
function makeCard(t, back) {
  const el = document.createElement('article'); el.className = 'cardx' + (back ? ' back' : ''); el.innerHTML = cardHTML(t); el.dataset.id = t.id;
  el.setAttribute('aria-label', `${t.genre}の曲（曲名は伏せています）`);
  return el;
}
function render() {
  stack.innerHTML = '';
  if (!cur) {
    stack.innerHTML = netFails >= 3 ? `<div class="empty">曲の情報を取ってこられませんでした。<br>通信を確かめて、<button class="pill" id="retry">もう一度ためす</button><small class="err">${esc(lastErr)}</small></div>`
      : `<div class="empty">選べる曲がなくなりました。<br>おすすめを見てみましょう。<small class="err">${esc(lastErr)}</small></div>`;
    const r = $('retry'); if (r) r.onclick = () => { netFails = 0; loadCur(); };
    syncUI(); return;
  }
  if (nxt) stack.appendChild(makeCard(nxt, true));
  const el = makeCard(cur, false); stack.appendChild(el); bindDrag(el);
  syncUI(); syncPlay();
}
function prepNext() {
  if (!cur || nxt || nxtP) return;
  nxtP = pickNext(new Set([cur.id])).then(t => { nxtP = null; if (t && cur && t.id !== cur.id && !nxt) { nxt = t; const pre = new Audio(); pre.preload = 'metadata'; pre.src = t.prev; if (!stack.querySelector('.cardx.back') && cur) stack.prepend(makeCard(nxt, true)); } });
}
let loadSeq = 0;
async function loadCur() {
  const my = ++loadSeq;
  stack.innerHTML = '<div class="empty"><div class="spin1"></div>曲を探しています…</div>'; syncUI();
  const t = await pickNext();
  if (my !== loadSeq) return; // あとから始まった読み込みがあれば、そちらを使う
  cur = t; nxt = null; render();
  if (cur) { if (!revealing) play(cur); prepNext(); }
}
function syncUI() {
  const n = hist.length;
  $('pt').textContent = `${Math.min(n, goal)} / ${goal}`;
  $('pb').style.width = Math.min(100, n / goal * 100) + '%';
  $('see').disabled = n < MIN_SEE;
  $('undo').disabled = !n || !TRACKS.has((hist[n - 1] || {}).id);
  ['bno', 'bok', 'bsp'].forEach(id => $(id).disabled = !cur || revealing);
}

// 振り分けたら、その曲の正体（ジャケット・曲名・アーティスト）を見せる。
// 正体を見ている間は同じ曲がそのまま流れ続け、「次の曲へ」を押すまで次の曲は鳴らさない（曲名と音がズレないように）
const VERD = {like: ['♥', '好き'], nope: ['✕', 'いまいち'], super: ['★', 'すごく好き']};
let revealing = false;
function reveal(t, v) {
  const r = $('reveal'), last = hist.length >= goal;
  r.innerHTML = `<div class="rvbox"><p class="vd ${v}">${VERD[v][0]} ${VERD[v][1]}</p>
    <div class="jk"><img src="${esc(t.art)}" alt="${esc(t.t)}のジャケット" referrerpolicy="no-referrer"></div>
    <p class="rk">いま聴いていたのは</p><h3>${esc(t.t)}</h3><p class="ra">${esc(t.a)}${t.year ? `・${esc(t.year)}年` : ''}</p>
    <div class="rbt">${badge(t)}<button class="nextb" id="nextb">${last ? 'おすすめを見る' : '次の曲へ'} ▶</button></div>
    <span class="cr">${COURTESY}</span></div>`;
  r.classList.add('show'); revealing = true; syncUI();
  $('nextb').onclick = advance;
  // 同じ曲を続けて流す（試聴の終わりまで）。10秒で止まっていたら続きから
  if (au.src && au.src === new URL(t.prev, location.href).href) { playing = t.id; au.dataset.limit = 30; au.volume = 1; const pr = au.play(); if (pr) pr.catch(() => {}); syncPlay(); }
}
function hideReveal() { $('reveal').classList.remove('show'); revealing = false; syncUI(); }
function advance() {
  if (!revealing) return;
  hideReveal(); stop();
  if (hist.length === goal && !$('result').classList.contains('open')) { showResult(true); return; }
  if (cur) play(cur); else loadCur(); // 「次の曲へ」を押したこの操作の中で鳴らす（スマホの自動再生対策）
}

let busy = false;
function decide(v) {
  if (!cur || busy || revealing) return;
  const el = stack.querySelector('.cardx:not(.back)'); busy = true;
  const dx = v === 'like' ? 1 : v === 'nope' ? -1 : 0, dy = v === 'super' ? -1 : 0;
  if (el) {
    el.classList.remove('snap'); el.classList.add('fly');
    el.querySelector('.stamp.' + v).style.opacity = 1;
    el.style.transform = `translate(${dx * innerWidth * 1.1}px, ${dy * innerHeight}px) rotate(${dx * 24}deg)`;
    el.style.opacity = 0;
  }
  const t = cur;
  hist.push({id: t.id, v, a: t.seed, g: t.genre}); save(); hideHint();
  const next = nxt && !seen().has(nxt.id) ? nxt : null;
  reveal(t, v);
  setTimeout(() => {
    busy = false; cur = next; nxt = null; render();
    if (cur) prepNext(); else loadCur();
  }, 260);
}
function undo() {
  if (!hist.length || busy) return;
  const t = TRACKS.get(hist[hist.length - 1].id); if (!t) return;
  hist.pop(); save(); hideReveal();
  nxt = cur; cur = t; render(); play(cur);
}

// 指・マウスでスワイプ（スワイプ書店と同じ動き）。動かさずにタップしたら再生/停止
function bindDrag(el) {
  let sx = 0, sy = 0, dx = 0, dy = 0, id = null, t0 = 0, moved = false;
  const st = {like: el.querySelector('.stamp.like'), nope: el.querySelector('.stamp.nope'), super: el.querySelector('.stamp.super')};
  el.addEventListener('pointerdown', e => {
    if (e.target.closest('a') || busy) return;
    id = e.pointerId; sx = e.clientX; sy = e.clientY; dx = dy = 0; t0 = performance.now(); moved = false;
    el.setPointerCapture(id); el.classList.remove('snap'); el.style.cursor = 'grabbing';
  });
  el.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    dx = e.clientX - sx; dy = e.clientY - sy; if (Math.hypot(dx, dy) > 6) moved = true;
    el.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 18}deg)`;
    const up = -dy > Math.abs(dx) * 1.2;
    st.like.style.opacity = up ? 0 : Math.max(0, Math.min(1, dx / 90));
    st.nope.style.opacity = up ? 0 : Math.max(0, Math.min(1, -dx / 90));
    st.super.style.opacity = up ? Math.max(0, Math.min(1, -dy / 110)) : 0;
  });
  const end = e => {
    if (e.pointerId !== id) return; id = null; el.style.cursor = '';
    const dt = Math.max(1, performance.now() - t0), vx = dx / dt;
    const up = -dy > Math.abs(dx) * 1.2;
    if (up && -dy > 110) return decide('super');
    if (dx > 100 || (vx > 0.6 && dx > 40)) return decide('like');
    if (dx < -100 || (vx < -0.6 && dx < -40)) return decide('nope');
    el.classList.add('snap'); el.style.transform = ''; Object.values(st).forEach(s => s.style.opacity = 0);
    if (!moved && e.type === 'pointerup' && cur) toggle(cur);
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
function toggle(t, limit) { if (playing === t.id && !au.paused) stop(); else play(t, limit); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-play]'); if (!b || b.closest('.cardx')) return; // カードの中はbindDragが受け持つ
  const t = TRACKS.get(b.dataset.play); if (t) toggle(t, 30);
});

// ---- 結果 ----
async function showResult(done) {
  stop();
  $('rbody').innerHTML = '<div class="empty st"><div class="spin1"></div>おすすめを探しています…</div>';
  $('result').classList.add('open'); $('result').scrollTop = 0;
  const M = model(), recs = await recommend(8);
  if (!$('result').classList.contains('open')) return;
  const liked = hist.filter(h => W[h.v] > 0).sort((a, b) => W[b.v] - W[a.v]).map(h => TRACKS.get(h.id)).filter(Boolean);
  const favs = SEEDS.map(s => s.genre).filter(g => M.pos[g] > 0).sort((a, b) => M.pref[b] - M.pref[a]).slice(0, 4);
  const notFor = SEEDS.map(s => s.genre).filter(g => M.neg[g] > 0 && M.pref[g] < 0.34).slice(0, 3);
  const row = (t, top, why) => `<div class="rec${top ? ' top' : ''}"><div class="ci"><img src="${esc(t.art)}" alt="${esc(t.t)}のジャケット" loading="lazy" referrerpolicy="no-referrer"><button class="pb" data-play="${esc(t.id)}" aria-label="試聴する"><span class="ic"></span></button></div><div class="bd">
    ${why ? `<p class="why">${top ? 'いちばんのおすすめ ・ ' : ''}${esc(why)}</p>` : ''}<h3>${esc(t.t)}</h3><div class="au">${esc(t.a)}・${esc(t.genre)}${t.year ? `・${esc(t.year)}年` : ''}</div>
    ${badge(t)}<span class="cr">${COURTESY}</span></div></div>`;
  $('rbody').innerHTML = `
    <h2>${M.likes ? 'あなたへのおすすめ' : 'まだ好みがわかりません'}</h2>
    <p class="lead">${M.likes ? `${hist.length}曲のイントロから選びました。${done ? '' : 'もっと振り分けると、さらに好みに近づきます。'}` : '「好き」の曲がまだないので、いろいろなジャンルから選びました。'}</p>
    ${favs.length ? `<div class="taste">${favs.map(g => `<span>${esc(g)}</span>`).join('')}${notFor.map(g => `<span class="l">${esc(g)}は控えめ</span>`).join('')}</div>` : ''}
    ${recs.length ? recs.map((r, i) => row(r.t, i === 0, r.why)).join('') : '<p class="lead">今はおすすめを出せませんでした。もう少し振り分けてみてください。</p>'}
    ${liked.length ? `<h4>好きだった曲（${liked.length}曲）</h4>${liked.map(t => row(t, false, '')).join('')}` : ''}
    <div class="row"><button class="dark" id="more10">もう10曲聴く</button><button id="back">続きに戻る</button><button id="reset">はじめからやり直す</button></div>
    <p class="note">試聴・ジャケット・曲の情報は ${COURTESY}. 試聴は30秒までの宣伝用の音源で、曲によっては頭からではなく途中から始まります。<br>振り分けの記録はこの端末の中にだけ保存しています。</p>`;
  $('more10').onclick = () => { goal = Math.max(goal, hist.length) + 10; save(); closeResult(); };
  $('back').onclick = closeResult;
  $('reset').onclick = () => { hist = []; goal = GOAL; save(); cur = nxt = null; hideReveal(); closeResult(); openStart(); };
}
function closeResult() {
  $('result').classList.remove('open'); stop();
  if (cur) { render(); play(cur); prepNext(); } else if (!$('start').classList.contains('open')) loadCur();
}

// ---- はじめの画面（「はじめる」でスマホの音を有効にする） ----
function openStart() { $('start').classList.add('open'); $('go').disabled = !SEEDS.length; $('go').textContent = hist.length ? `続きから聴く（${hist.length}曲済み）` : 'はじめる'; }
$('go').onclick = () => {
  unlock(); $('start').classList.remove('open'); cur = nxt = null;
  if (!hist.length) { hintEl = document.createElement('div'); hintEl.className = 'hint'; hintEl.textContent = '右へ＝好き ・ 左へ＝いまいち ・ 上へ＝すごく好き'; }
  loadCur().then(() => { if (hintEl && !hintEl.isConnected && cur) stack.appendChild(hintEl); });
};

// ---- 操作 ----
$('bok').onclick = () => decide('like');
$('bno').onclick = () => decide('nope');
$('bsp').onclick = () => decide('super');
$('undo').onclick = undo;
$('see').onclick = () => { hideReveal(); showResult(hist.length >= goal); };
addEventListener('keydown', e => {
  if ($('start').classList.contains('open')) return;
  if ($('result').classList.contains('open')) { if (e.key === 'Escape') closeResult(); return; }
  if (revealing) { if (['Enter', ' ', 'ArrowRight', 'ArrowLeft', 'ArrowUp'].includes(e.key)) { e.preventDefault(); advance(); } else if (e.key === 'z' || e.key === 'Backspace') undo(); return; }
  if (e.key === 'ArrowRight') decide('like'); else if (e.key === 'ArrowLeft') decide('nope'); else if (e.key === 'ArrowUp') { e.preventDefault(); decide('super'); }
  else if (e.key === ' ') { e.preventDefault(); if (cur) toggle(cur); } else if (e.key === 'z' || e.key === 'Backspace') undo();
});
let hintEl = null;
function hideHint() { if (hintEl) { const h = hintEl; h.style.opacity = 0; setTimeout(() => h.remove(), 500); hintEl = null; } }

// 開いたらすぐ、最初の数組の曲を取りに行っておく（「はじめる」を押してから待たないように）
syncUI(); openStart();
for (const g of shuffle(SEEDS.slice()).slice(0, 2)) ensurePool(shuffle(g.artists.slice())[0]);
})();
