// BGMと環境音: すべてブラウザの中で音を作っています（録音素材を使わないので著作権の心配がありません）
//   BGM … オルゴール風に、やさしい音をその場で自動演奏
//   雨音 … 窓の外の雨
//   カフェ … カフェのざわめきとカップの音（カフェに近づくほど大きく）
//   ページ … 本を手に取ったときの、ページをめくる音
// 右上の「♪」ボタンで切り替え。設定はこのブラウザに保存されます。
(() => {
const K = window.KOMOREBI; if (!K) return;
const KEY = 'komorebi-sound';
const DEF = {bgm: true, rain: false, cafe: true, page: true, vol: 0.6, on: false};
let S = {...DEF}; try { S = {...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}')}; } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

let ctx = null, master, bus = {}, noiseBuf = null, A = null, timers = [];
function noise(seconds = 2, brown = false) {
  const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate), d = b.getChannelData(0);
  let last = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
  return b;
}
function loopSrc(buf) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; }
function gainNode(v, to) { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; }
function filt(type, f, q = 0.7) { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }

function build() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = gainNode(S.vol, ctx.destination);
  noiseBuf = noise(2);
  // 残響がわりのやわらかいディレイ（BGM用）
  const dl = ctx.createDelay(1); dl.delayTime.value = 0.33; const fb = gainNode(0.32, dl); dl.connect(fb); const wet = gainNode(0.35, master); dl.connect(wet);
  bus.bgm = gainNode(0, master); bus.bgm.connect(dl);
  // 雨: 白いノイズを2つの帯域に分けて、ざーっと＋しとしと
  bus.rain = gainNode(0, master);
  const r1 = loopSrc(noiseBuf), lp = filt('lowpass', 1400), hp = filt('highpass', 300); r1.connect(hp); hp.connect(lp); lp.connect(gainNode(0.32, bus.rain));
  const r2 = loopSrc(noise(3)), bp = filt('bandpass', 4200, 0.8); r2.connect(bp); bp.connect(gainNode(0.06, bus.rain));
  // カフェ: 低いざわめき（ゆっくり強弱）＋ときどきカップの音
  bus.cafe = gainNode(0, master);
  const c1 = loopSrc(noise(4, true)), clp = filt('lowpass', 520), cg = gainNode(0.5, bus.cafe); c1.connect(clp); clp.connect(cg);
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13; const lg = gainNode(0.18, cg.gain); lfo.connect(lg); lfo.start();
  const c2 = loopSrc(noise(3)), cbp = filt('bandpass', 900, 1.5), cg2 = gainNode(0.05, bus.cafe); c2.connect(cbp); cbp.connect(cg2);
  bus.page = gainNode(1, master);
  apply();
  timers.push(setInterval(tickBGM, 120), setInterval(clink, 2600));
}

// ---- BGM: オルゴール風の自動演奏 ----
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21]; // ペンタトニック（どの音を重ねても濁りにくい）
const ROOTS = [60, 65, 57, 62]; // C, F, A, D を数小節ごとに
let nextAt = 0, step = 0;
function note(midi, t, len = 2.4, vol = 0.12) {
  const f = 440 * Math.pow(2, (midi - 69) / 12), g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  g.connect(bus.bgm);
  [[1, 'sine', 1], [2, 'sine', 0.35], [3.01, 'triangle', 0.12]].forEach(([m, type, a]) => { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; o.frequency.value = f * m; og.gain.value = a; o.connect(og); og.connect(g); o.start(t); o.stop(t + len + 0.1); });
}
function tickBGM() {
  if (!ctx || !S.on || !S.bgm) return;
  const now = ctx.currentTime; if (nextAt < now) nextAt = now + 0.05;
  while (nextAt < now + 0.4) {
    const root = ROOTS[Math.floor(step / 16) % ROOTS.length], beat = step % 16;
    if (beat % 8 === 0) { note(root - 12, nextAt, 3.5, 0.07); note(root - 5, nextAt, 3.5, 0.05); }
    if (Math.random() < (beat % 2 ? 0.35 : 0.7)) note(root + SCALE[Math.floor(Math.random() * SCALE.length)], nextAt, 2.2, 0.08 + Math.random() * 0.05);
    nextAt += 0.42; step++;
  }
}
// カップとお皿の「カチャ」
function clink() {
  if (!ctx || !S.on || !S.cafe || Math.random() < 0.4) return;
  const t = ctx.currentTime + Math.random();
  [2600, 3900, 5200].forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * (0.95 + Math.random() * 0.1); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05 / (i + 1), t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25); o.connect(g); g.connect(bus.cafe); o.start(t); o.stop(t + 0.3); });
}
// ページをめくる音: ノイズを高い方へなでる
function page() {
  if (!ctx || !S.on || !S.page) return;
  const t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const bp = filt('bandpass', 1800, 0.9), g = ctx.createGain();
  bp.frequency.setValueAtTime(1500, t); bp.frequency.exponentialRampToValueAtTime(6000, t + 0.22);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
  s.connect(bp); bp.connect(g); g.connect(bus.page); s.start(t, Math.random()); s.stop(t + 0.35);
}

let cafeNear = 0.5;
function apply() {
  if (!ctx) return;
  const t = ctx.currentTime, on = S.on ? 1 : 0, set = (n, v) => n.gain.setTargetAtTime(v, t, 0.3);
  set(master, S.vol); set(bus.bgm, on * (S.bgm ? 0.8 : 0)); set(bus.rain, on * (S.rain ? 0.9 : 0)); set(bus.cafe, on * (S.cafe ? cafeNear : 0));
  if (S.on && ctx.state === 'suspended') ctx.resume();
}
function start() { if (!ctx) build(); else apply(); }

// ---- 画面: 右上の ♪ ボタンと設定パネル ----
const css = document.createElement('style');
css.textContent = `
#sndbtn{min-width:44px;padding:0 12px;font-size:16px}
#sndbtn[aria-pressed="true"]{background:#2b2118;color:#fbf6ec;border-color:#2b2118}
#sndpanel{position:fixed;top:68px;right:16px;width:min(280px,calc(100% - 32px));background:rgba(251,247,240,.97);border:1px solid #dccab0;border-radius:14px;padding:14px 16px;box-shadow:0 10px 30px rgba(60,40,20,.15);z-index:3;display:none}
#sndpanel.open{display:block}
#sndpanel h4{margin:0 0 8px;font:700 16px "Shippori Mincho",serif}
#sndpanel label{display:flex;align-items:center;gap:10px;min-height:40px;font-size:14px;cursor:pointer}
#sndpanel input[type=checkbox]{width:20px;height:20px;accent-color:#2b2118}
#sndpanel input[type=range]{width:100%;accent-color:#2b2118}
#sndpanel .main{font-weight:700;border-bottom:1px solid #ece2d2;margin-bottom:4px;padding-bottom:4px}
#sndpanel p{margin:8px 0 0;font-size:12px;color:#6e5c48}
`;
document.head.appendChild(css);
const btn = document.createElement('button'); btn.className = 'hbtn'; btn.id = 'sndbtn'; btn.setAttribute('aria-label', 'BGMと環境音'); btn.textContent = '♪';
const panel = document.createElement('div'); panel.id = 'sndpanel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'BGMと環境音');
panel.innerHTML = `<h4>BGMと環境音</h4>
  <label class="main"><input type="checkbox" data-k="on">音を出す</label>
  <label><input type="checkbox" data-k="bgm">BGM（オルゴール）</label>
  <label><input type="checkbox" data-k="rain">雨音</label>
  <label><input type="checkbox" data-k="cafe">カフェのざわめき</label>
  <label><input type="checkbox" data-k="page">ページをめくる音</label>
  <label><span style="white-space:nowrap">音量</span><input type="range" min="0" max="1" step="0.05" data-k="vol"></label>
  <p>音はすべてその場で作っています。設定はこのブラウザに保存されます。</p>`;
function sync() { panel.querySelectorAll('[data-k]').forEach(el => { if (el.type === 'checkbox') el.checked = !!S[el.dataset.k]; else el.value = S[el.dataset.k]; }); btn.setAttribute('aria-pressed', S.on ? 'true' : 'false'); }
panel.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; S[k] = e.target.type === 'checkbox' ? e.target.checked : +e.target.value; if (k !== 'on' && k !== 'vol' && e.target.checked) S.on = true; save(); sync(); start(); });
btn.addEventListener('click', () => { const open = !panel.classList.contains('open'); panel.classList.toggle('open', open); if (open && !S.on) { S.on = true; save(); sync(); start(); } });
document.addEventListener('pointerdown', e => { if (panel.classList.contains('open') && !panel.contains(e.target) && e.target !== btn) panel.classList.remove('open'); });
// 前回「音を出す」にしていた人は、最初に画面に触れたときに鳴らす（ブラウザの決まりで、触れる前は鳴らせない）
if (S.on) document.addEventListener('pointerdown', function first() { document.removeEventListener('pointerdown', first); start(); }, {once: true});

K.panelHooks.push(() => page());
K.page = page; // 試し読みなどからも鳴らせるように
K.ready(api => {
  A = api;
  const hud = document.querySelector('.hud-r'); if (hud) hud.appendChild(btn);
  document.body.appendChild(panel); sync();
  // カフェに近いほどカフェの音を大きく（カフェカウンターは 1F の x=8, z=11 あたり）
  setInterval(() => {
    if (!ctx || !S.on) return;
    const p = A.cam.position, d = Math.hypot(p.x - 8, p.z - 11) + (p.y > 3 ? 6 : 0);
    const v = 0.15 + 0.85 * Math.max(0, 1 - d / 16); if (Math.abs(v - cafeNear) > 0.03) { cafeNear = v; apply(); }
  }, 500);
});
})();
