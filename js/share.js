// SNSで本をシェア: 本のパネルの「この本をシェア」から、店内の景色つきの画像を作ってシェアします。
// シェアされたリンク（?book=タイトル）から来た人には、その本をすぐに見せます。
(() => {
const K = window.KOMOREBI; if (!K) return;
const SHOP = 'こもれび書店';
let A = null, cur = null;

const css = document.createElement('style');
css.textContent = `
#pshare{width:100%;margin-top:10px}
.shimg{display:block;width:100%;border-radius:10px;box-shadow:0 8px 24px rgba(40,25,10,.18);margin:4px 0 12px;background:#efe7da;aspect-ratio:1200/630}
.shbtns{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px}
.shbtns .sbtn{width:100%}
.sbtn.sx{background:#000;color:#fff;border-color:#000}
.sbtn.line{background:#06c755;color:#fff;border-color:#06c755}
.sbtn.fb{background:#1877f2;color:#fff;border-color:#1877f2}
`;
document.head.appendChild(css);

function searchUrl(q) { // 楽天のデータを使っているときは楽天ブックス、それ以外はAmazonで探す
  const src = window.SHOP_SOURCE || {};
  if (src.name !== 'rakuten') return A.kindleSearch(q);
  const u = 'https://books.rakuten.co.jp/search?sitem=' + encodeURIComponent(q);
  return src.affiliateId ? 'https://hb.afl.rakuten.co.jp/hgc/' + encodeURIComponent(src.affiliateId) + '/?pc=' + encodeURIComponent(u) + '&m=' + encodeURIComponent(u) : u;
}
const bookUrl = b => location.origin + location.pathname + '?book=' + encodeURIComponent(b.t);
const shareText = b => `『${b.t}』（${b.a}）を、3Dの本屋「${SHOP}」で見つけました。`;

function wrap(g, text, maxW, max) {
  const lines = []; let line = '';
  for (const ch of text) { if (g.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; if (lines.length === max) break; } else line += ch; }
  if (line && lines.length < max) lines.push(line);
  if (lines.length === max && lines.join('').length < text.length) lines[max - 1] = lines[max - 1].slice(0, -1) + '…';
  return lines;
}
// 店内の今の景色（パネルの裏の3D画面）を撮る
function snapshot() {
  A.renderer.render(A.scene, A.cam);
  return A.renderer.domElement; // render の直後なら中身が読める
}
// シェア用の画像（1200×630、SNSで見やすい横長）
function makeImage(b) {
  const W = 1200, H = 630, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const src = snapshot(), sw = src.width, sh = src.height, s = Math.max(W / sw, H / sh);
  g.drawImage(src, (W - sw * s) / 2, (H - sh * s) / 2, sw * s, sh * s);
  const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(30,22,14,.05)'); gr.addColorStop(0.45, 'rgba(30,22,14,.25)'); gr.addColorStop(1, 'rgba(30,22,14,.8)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // 右側にカード
  const cx = 600, cy = 60, cw = 560, ch = 510;
  g.fillStyle = 'rgba(251,247,240,.96)'; g.beginPath(); if (g.roundRect) g.roundRect(cx, cy, cw, ch, 22); else g.rect(cx, cy, cw, ch); g.fill();
  g.drawImage(A.coverCanvas(b, b.col), cx + 36, cy + 40, 180, 252);
  g.fillStyle = '#9a3a2a'; g.font = '700 22px "Zen Kaku Gothic New",sans-serif'; g.textBaseline = 'top'; g.fillText('見つけた一冊', cx + 248, cy + 44);
  g.fillStyle = '#2b2118'; g.font = '700 46px "Shippori Mincho",serif';
  const tl = wrap(g, b.t, cw - 280, 3); tl.forEach((s, i) => g.fillText(s, cx + 248, cy + 82 + i * 56));
  g.fillStyle = '#6e5c48'; g.font = '400 26px "Zen Kaku Gothic New",sans-serif'; g.fillText(b.a, cx + 248, cy + 92 + tl.length * 56);
  const pop = (window.SHOP_POP || {})[b.t] || b.d || '';
  if (pop) { g.fillStyle = '#3a2a1a'; g.font = '400 25px "Yomogi","Zen Kaku Gothic New",sans-serif'; wrap(g, pop, cw - 72, 3).forEach((s, i) => g.fillText(s, cx + 36, cy + 320 + i * 38)); }
  g.fillStyle = '#d8b46a'; g.fillRect(cx + 36, cy + ch - 70, cw - 72, 2);
  g.fillStyle = '#2b2118'; g.font = '700 30px "Shippori Mincho",serif'; g.fillText(SHOP, cx + 36, cy + ch - 54);
  g.fillStyle = '#6e5c48'; g.font = '400 20px "Zen Kaku Gothic New",sans-serif'; g.textAlign = 'right'; g.fillText('3Dの本屋を歩いて本を探そう', cx + cw - 36, cy + ch - 46);
  return c;
}

async function openShare(b) {
  const c = makeImage(b), url = bookUrl(b), text = shareText(b), esc = A.esc;
  const dataUrl = c.toDataURL('image/png'), fname = `komorebi-${b.t}.png`.replace(/[\\/:*?"<>|]/g, '');
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  const file = blob && typeof File === 'function' ? new File([blob], fname, {type: 'image/png'}) : null;
  const canFile = !!(file && navigator.canShare && navigator.canShare({files: [file]}));
  const tag = encodeURIComponent('こもれび書店,読書');
  A.openModal(`<h3>この本をシェア</h3><p class="lead">今いる店内の景色と、本のカードを1枚の画像にしました。</p>
    <img class="shimg" src="${dataUrl}" alt="『${esc(b.t)}』のシェア用画像（店内の景色と本のカード）">
    <div class="shbtns">
      ${canFile ? '<button class="sbtn dark" id="shnative">画像つきでシェア</button>' : ''}
      <a class="sbtn sx" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}&hashtags=${tag}">X でポスト</a>
      <a class="sbtn line" target="_blank" rel="noopener" href="https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}">LINE で送る</a>
      <a class="sbtn fb" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}">Facebook</a>
      <a class="sbtn" href="${dataUrl}" download="${esc(fname)}">画像を保存</a>
      <button class="sbtn" id="shcopy">リンクをコピー</button>
    </div>
    <p class="disc">X・LINE・Facebook ではリンクがシェアされます。画像も載せたいときは「画像を保存」してから投稿に添えてください。${canFile ? 'スマホでは「画像つきでシェア」で画像ごと送れます。' : ''}</p>`);
  if (canFile) A.$('shnative').addEventListener('click', () => navigator.share({files: [file], title: SHOP, text: text + ' ' + url}).catch(() => {}));
  A.$('shcopy').addEventListener('click', e => {
    const done = () => { e.target.textContent = 'コピーしました'; };
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, () => prompt('このリンクをコピーしてください', url)); else prompt('このリンクをコピーしてください', url);
  });
}

// 本のパネルに「この本をシェア」ボタン
K.panelHooks.push(b => {
  cur = b;
  if (!A || document.getElementById('pshare')) return;
  const btn = document.createElement('button'); btn.id = 'pshare'; btn.className = 'sbtn'; btn.textContent = 'この本をシェア';
  const after = document.getElementById('ptry') || document.getElementById('pwl'); after.after(btn);
  btn.addEventListener('click', () => cur && openShare(cur));
});

K.ready(api => {
  A = api;
  // シェアされたリンクから来た人: その本の棚の前に立って、本のパネルを開く
  const t = new URLSearchParams(location.search).get('book'); if (!t) return;
  setTimeout(() => {
    const b = A.ALL.find(x => x.t === t) || (K.extraItems || []).find(x => x.t === t); // セールの本や3FのCDも
    if (b) { if (A.spots[b.genre]) A.goShelf(b.genre); A.openPanel(b); }
    else A.openModal(`<h3>『${A.esc(t)}』</h3><p class="lead">この本は、いまは店頭にありません（棚は入れ替わることがあります）。</p><div class="acts"><a class="sbtn dark" href="${A.esc(searchUrl(t))}" target="_blank" rel="noopener sponsored">ネット書店で探す</a></div><p class="disc">${A.esc(A.DISC)}</p>`);
  }, 600);
});
})();
