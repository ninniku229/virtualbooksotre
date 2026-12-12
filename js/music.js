// イントロ選曲（music.html）
// 曲名もアーティスト名も伏せたまま、試聴の最初の数秒だけで「好き / いまいち / すごく好き」を振り分ける。
// 振り分けた直後に正体（ジャケット・曲名・アーティスト）を見せ、15曲でおすすめの曲を出す。
// 曲は決まった一覧を使わず、ランダムな検索語で iTunes を検索した結果からランダムに出す（好みはおすすめにだけ使う）。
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
const API = 'https://itunes.apple.com/search', LOOKUP = 'https://itunes.apple.com/lookup';
const COURTESY = 'provided courtesy of iTunes';
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[\s　.,'’!?・]/g, '');
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---- 曲の出どころ ----
// 決まったアーティスト一覧は使わない。毎回、ランダムな検索語（ひらがな・カタカナ1文字か英字1〜2文字）で
// iTunes の日本のストアを検索し、出てきた曲（最大200曲）の中からランダムに選ぶ。ジャンルもアーティストもそこまで任せる。
let lastErr = '';
const KANA = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわん';
const KATA = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン';
const ABC = 'abcdefghijklmnopqrstuvwxyz';
const VOWEL = 'aeiou';
function randomTerm() {
  const r = Math.random(), pick = s => s[Math.floor(Math.random() * s.length)];
  if (r < 0.3) return pick(KANA);
  if (r < 0.55) return pick(KATA);
  if (r < 0.7) return pick(ABC);
  return Math.random() < 0.5 ? pick(ABC) + pick(VOWEL) : pick(VOWEL) + pick(ABC); // 英字2文字（読める組み合わせを多めに）
}
// ジャンル名（iTunesの primaryGenreName）からネオンの色を決める
const NEON = ['#ff3fa4', '#33e1ff', '#ffc44d', '#5dffa8', '#b388ff', '#ff4d6d', '#ff4fd8', '#3fb8ff'];
const genreColor = g => { let h = 0; for (const c of String(g)) h = (h * 31 + c.charCodeAt(0)) | 0; return NEON[Math.abs(h) % NEON.length]; };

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
async function jsonp(url, params) {
  await slot();
  return new Promise((resolve, reject) => {
    const name = '__intro_cb' + (++cbn), sc = document.createElement('script');
    let done = false;
    const fin = (err, data) => { if (done) return; done = true; delete window[name]; sc.remove(); clearTimeout(timer); err ? reject(err) : resolve(data); };
    const timer = setTimeout(() => fin(new Error('timeout')), 12000);
    window[name] = data => fin(null, data);
    sc.onerror = () => fin(new Error('network'));
    sc.src = url + '?' + new URLSearchParams({...params, callback: name});
    document.head.appendChild(sc);
  });
}

// ---- 取ってきた曲（ページを開いている間だけメモリに持つ） ----
const POOLS = new Map();   // 'q:検索語' か 'a:アーティストID' -> {st:'loading'|'ok'|'fail', tracks:[], used:0, p:Promise}
const TRACKS = new Map();  // trackId -> track
const BASE = {country: 'JP', lang: 'ja_jp', media: 'music', entity: 'song'};
// まず自サイトの中継、だめならiTunesを直接（JSONP）
let relayDead = false; // 中継そのものに届かない（通信エラー）ときは、以後は直接だけにする
async function fetchSongs(key) {
  const [kind, v] = [key.slice(0, 1), key.slice(2)];
  if (!relayDead) try {
    const r = await fetch('api/songs?' + (kind === 'q' ? 'q=' : 'artist=') + encodeURIComponent(v));
    const j = await r.json().catch(() => null);
    if (r.ok && j && Array.isArray(j.results)) return j.results;
    lastErr = 'relay ' + r.status + (j && j.error ? ' ' + j.error : '');
  } catch (e) { lastErr = 'relay ' + (e && e.message || e); relayDead = true; }
  try {
    const d = kind === 'q' ? await jsonp(API, {...BASE, term: v, limit: 200}) : await jsonp(LOOKUP, {...BASE, id: v, limit: 50});
    return (d && d.results) || [];
  } catch (e) { lastErr += ' / itunes ' + (e && e.message || e); throw e; }
}
const toTrack = r => ({
  id: String(r.trackId), t: r.trackName, a: r.artistName, ai: String(r.artistId || ''), genre: r.primaryGenreName || 'その他',
  art: String(r.artworkUrl100 || '').replace(/\/\d+x\d+(bb)?\.(jpg|png)$/, '/600x600bb.jpg'),
  prev: r.previewUrl, url: r.trackViewUrl, year: String(r.releaseDate || '').slice(0, 4), album: r.collectionName || '',
});
function ensurePool(key) {
  let p = POOLS.get(key);
  if (p) return p.p;
  p = {st: 'loading', tracks: [], used: 0}; POOLS.set(key, p);
  p.p = fetchSongs(key)
    .then(results => {
      const names = new Set(), out = [];
      for (const r of results) {
        if (!r || r.kind !== 'song' || !r.previewUrl || !r.trackId || !r.trackViewUrl) continue;
        // ライブ版・リマスターなど同じ曲の別版は1つだけ
        const tn = norm(r.artistName) + '|' + norm(String(r.trackName).replace(/\s*[(\[（［].*?[)\]）］]\s*/g, '').replace(/\s+-\s+.*$/, ''));
        if (names.has(tn)) continue; names.add(tn);
        const t = TRACKS.get(String(r.trackId)) || toTrack(r);
        out.push(t); TRACKS.set(t.id, t);
      }
      if (!out.length) lastErr = `${key}: 曲なし（${results.length}件中）`;
      p.tracks = shuffle(out); p.st = out.length ? 'ok' : 'fail';
    })
    .catch(() => { p.st = 'fail'; POOLS.delete(key); netFails++; });
  return p.p;
}
let netFails = 0;

// ---- 好みの記録 ----
const W = {like: 1, super: 2, nope: -0.7};
let hist = [];  // [{id, v, a: アーティスト名, ai: アーティストID, g: ジャンル}]
let goal = GOAL;
try {
  const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
  if (s && Array.isArray(s.hist)) { hist = s.hist.filter(h => h && h.id && W[h.v] != null && h.g); goal = Math.max(GOAL, s.goal || GOAL); }
} catch (e) {}
const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify({hist, goal})); } catch (e) {} };
const seen = () => new Set(hist.map(h => h.id));

function model() {
  const pos = {}, neg = {}, art = {}, artName = {}; let likes = 0;
  for (const h of hist) {
    const w = W[h.v]; pos[h.g] ||= 0; neg[h.g] ||= 0;
    if (w > 0) { pos[h.g] += w; likes++; } else neg[h.g] += 1;
    const k = h.ai || h.a; art[k] = (art[k] || 0) + w; artName[k] = h.a;
  }
  const pref = g => { const a = 1 + (pos[g] || 0), c = 1 + (neg[g] || 0); return a / (a + c); };
  return {pos, neg, art, artName, pref, likes};
}

// 次に聴かせる曲: ランダムな検索語の結果からランダムに1曲。
// 同じ検索語からは3曲まで（偏らないように）。直前10曲と同じアーティストは避ける
const PER_POOL = 3;
async function pickNext(skip = new Set()) {
  for (let tries = 0; tries < 8; tries++) {
    const S = seen(), recentA = new Set(hist.slice(-10).map(h => h.ai || h.a));
    for (const id of skip) { const t = TRACKS.get(id); if (t) recentA.add(t.ai || t.a); }
    const usable = p => p.st === 'ok' && p.used < PER_POOL;
    const ready = [...POOLS.entries()].filter(([k, p]) => k.startsWith('q:') && usable(p));
    // 取ってある結果がなければ新しい検索語で取りに行く。あっても4割は新しい検索語にする（問い合わせの上限に近いときは取ってある分を使う）
    let key;
    if (ready.length && (Math.random() < 0.6 || !canCall())) key = ready[Math.floor(Math.random() * ready.length)][0];
    else { do key = 'q:' + randomTerm(); while (POOLS.has(key) && !usable(POOLS.get(key)) && tries++ < 30); }
    await ensurePool(key);
    const p = POOLS.get(key);
    if (!p || p.st !== 'ok') { if (netFails >= 3) return null; continue; }
    const cand = p.tracks.filter(x => !S.has(x.id) && !skip.has(x.id) && !recentA.has(x.ai || x.a));
    if (!cand.length) { p.used = PER_POOL; continue; }
    p.used++;
    return cand[Math.floor(Math.random() * cand.length)];
  }
  return null;
}

// おすすめ: 好きだったアーティストの他の曲と、好きなジャンルの曲から
async function recommend(k = 8) {
  const M = model(), S = seen();
  // 好きだったアーティスト（多くて3組）の曲を取りに行く
  const topA = Object.keys(M.art).filter(a => M.art[a] > 0 && /^\d+$/.test(a)).sort((a, b) => M.art[b] - M.art[a]).slice(0, 3);
  await Promise.all(topA.map(a => ensurePool('a:' + a)));
  const scored = [];
  for (const t of TRACKS.values()) {
    const ak = t.ai || t.a;
    if (S.has(t.id) || (M.art[ak] || 0) < 0) continue;
    const s = M.pref(t.genre) * 1.5 + Math.max(0, M.art[ak] || 0) * 0.6 + Math.random() * 0.25;
    scored.push([s, t]);
  }
  scored.sort((x, y) => y[0] - x[0]);
  const out = [], perA = {}, perG = {};
  for (const [, t] of scored) {
    const ak = t.ai || t.a;
    if ((perA[ak] || 0) >= 2 || (perG[t.genre] || 0) >= 3) continue;
    perA[ak] = (perA[ak] || 0) + 1; perG[t.genre] = (perG[t.genre] || 0) + 1;
    const why = (M.art[ak] || 0) > 0 ? `${t.a}の曲が好きなあなたに` : M.pos[t.genre] > 0 ? `${t.genre}が好きなあなたに` : `${t.genre}からひとつ`;
    out.push({t, why});
    if (out.length >= k) break;
  }
  return out;
}

// ---- 音 ----
// 音は2つ用意して、片方で今の曲を鳴らし、もう片方で次の曲を先に読み込んでおく（次の曲がすぐ鳴るように）
let au = new Audio(), pre = new Audio(); au.preload = pre.preload = 'auto';
const abs = u => { try { return new URL(u, location.href).href; } catch (e) { return String(u); } };
function preloadAudio(t) {
  if (!t || abs(au.src) === abs(t.prev) || abs(pre.src) === abs(t.prev)) return;
  if (cur && t !== cur && abs(pre.src) === abs(cur.prev) && playing !== cur.id) return; // 次に鳴らす曲を読み込み中なら上書きしない
  try { pre.src = t.prev; pre.load && pre.load(); } catch (e) {} }
let playing = null; // 今鳴っている曲のid
// スマホは最初のタップの中で一度音を鳴らさないと、あとから再生できない。無音のWAVでロックを外す
const SILENT = (() => { // 0.05秒の無音（8kHz・8bit・モノラル）
  const n = 400, b = new Uint8Array(44 + n), d = new DataView(b.buffer), w = (o, s) => [...s].forEach((c, i) => b[o + i] = c.charCodeAt(0));
  w(0, 'RIFF'); d.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
  d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); w(36, 'data'); d.setUint32(40, n, true); b.fill(128, 44);
  return 'data:audio/wav;base64,' + btoa(String.fromCharCode(...b));
})();
function unlock() { for (const a of [au, pre]) try { a.src = SILENT; const p = a.play(); if (p) p.catch(() => {}); } catch (e) {} }
function play(t, limit = LISTEN) {
  if (!t) return;
  if (abs(pre.src) === abs(t.prev)) { au.pause(); [au, pre] = [pre, au]; } // 先に読み込んであった方に切り替える
  playing = t.id; au.dataset.limit = limit;
  if (abs(au.src) !== abs(t.prev)) au.src = t.prev;
  au.currentTime = 0; au.volume = 1;
  const p = au.play(); if (p) p.catch(() => { playing = null; syncPlay(); });
  syncPlay();
}
function stop() { au.pause(); playing = null; syncPlay(); }
for (const a of [au, pre]) {
  a.addEventListener('timeupdate', () => {
    if (a !== au) return;
    const lim = +au.dataset.limit || LISTEN, x = au.currentTime;
    if (x >= lim) { au.pause(); playing = null; syncPlay(true); return; }
    if (lim - x < 1) au.volume = Math.max(0, lim - x); // 最後の1秒で小さくする（iPhoneは音量を変えられないのでそのまま止まる）
    syncPlay();
  });
  a.addEventListener('ended', () => { if (a === au) { playing = null; syncPlay(true); } });
  a.addEventListener('error', () => { if (a === au && au.src !== SILENT && playing) { playing = null; syncPlay(); } });
}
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
  return `<div class="cv" style="--c:${esc(genreColor(t.genre))}">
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
  nxtP = pickNext(new Set([cur.id])).then(t => { nxtP = null; if (t && cur && t.id !== cur.id && !nxt) { nxt = t; preloadAudio(t); if (!stack.querySelector('.cardx.back') && cur) stack.prepend(makeCard(nxt, true)); } });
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
// 正体を見ている間は同じ曲がそのまま流れ続け（曲名と音がズレないように）、少しすると自動で次の曲へ進む。
// 画面のどこかをタップすればすぐ次へ。「もう少し聴く」で自動で進むのを止められる
const VERD = {like: ['♥', '好き'], nope: ['✕', 'いまいち'], super: ['★', 'すごく好き']};
const REVEAL_MS = 2200;
let revealing = false, revealTimer = 0;
function reveal(t, v) {
  const r = $('reveal'), last = hist.length >= goal;
  r.innerHTML = `<div class="rvbox"><p class="vd ${v}">${VERD[v][0]} ${VERD[v][1]}</p>
    <div class="jk"><img src="${esc(t.art)}" alt="${esc(t.t)}のジャケット" referrerpolicy="no-referrer"></div>
    <p class="rk">いま聴いていたのは</p><h3>${esc(t.t)}</h3><p class="ra">${esc(t.a)}${t.year ? `・${esc(t.year)}年` : ''}</p>
    <div class="rbt"><button class="nextb count" id="nextb" style="--d:${REVEAL_MS}ms">${last ? 'おすすめを見る' : '次の曲へ'} ▶</button><button class="holdb" id="holdb">もう少し聴く</button></div>
    <div class="rbt">${badge(t)}<span class="cr">${COURTESY}</span></div></div>`;
  r.classList.add('show'); revealing = true; syncUI();
  clearTimeout(revealTimer); revealTimer = setTimeout(advance, REVEAL_MS);
  $('nextb').onclick = e => { e.stopPropagation(); advance(); };
  $('holdb').onclick = e => { e.stopPropagation(); clearTimeout(revealTimer); $('nextb').classList.remove('count'); e.currentTarget.remove(); };
  r.onclick = e => { if (!e.target.closest('a,button')) advance(); };
  // 同じ曲を続けて流す（試聴の終わりまで）。10秒で止まっていたら続きから
  if (au.src && au.src === new URL(t.prev, location.href).href) { playing = t.id; au.dataset.limit = 30; au.volume = 1; const pr = au.play(); if (pr) pr.catch(() => {}); syncPlay(); }
}
function hideReveal() { clearTimeout(revealTimer); $('reveal').classList.remove('show'); revealing = false; syncUI(); }
function advance() {
  if (!revealing) return;
  hideReveal(); stop();
  if (hist.length === goal && !$('result').classList.contains('open')) { showResult(true); return; }
  if (cur) { play(cur); if (nxt) preloadAudio(nxt); } else loadCur(); // 「はじめる」で音を有効にしてあるので、自動で進んだときも鳴る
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
  hist.push({id: t.id, v, a: t.a, ai: t.ai, g: t.genre}); save(); hideHint();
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
  const favs = Object.keys(M.pos).filter(g => M.pos[g] > 0).sort((a, b) => M.pref(b) - M.pref(a) || M.pos[b] - M.pos[a]).slice(0, 4);
  const notFor = Object.keys(M.neg).filter(g => M.neg[g] > 0 && M.pref(g) < 0.34).slice(0, 3);
  const row = (t, top, why) => `<div class="rec${top ? ' top' : ''}"><div class="ci"><img src="${esc(t.art)}" alt="${esc(t.t)}のジャケット" loading="lazy" referrerpolicy="no-referrer"><button class="pb" data-play="${esc(t.id)}" aria-label="試聴する"><span class="ic"></span></button></div><div class="bd">
    ${why ? `<p class="why">${top ? 'いちばんのおすすめ ・ ' : ''}${esc(why)}</p>` : ''}<h3>${esc(t.t)}</h3><div class="au">${esc(t.a)}・${esc(t.genre)}${t.year ? `・${esc(t.year)}年` : ''}</div>
    ${badge(t)}<span class="cr">${COURTESY}</span></div></div>`;
  $('rbody').innerHTML = `
    <h2>${M.likes ? 'あなたへのおすすめ' : 'まだ好みがわかりません'}</h2>
    <p class="lead">${M.likes ? `${hist.length}曲のイントロから選びました。${done ? '' : 'もっと振り分けると、さらに好みに近づきます。'}` : '「好き」の曲がまだないので、聴いた曲に近いものから選びました。'}</p>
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
function openStart() { $('start').classList.add('open'); $('go').disabled = false; $('go').textContent = hist.length ? `続きから聴く（${hist.length}曲済み）` : 'はじめる'; }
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
for (let i = 0; i < 2; i++) ensurePool('q:' + randomTerm());
})();
