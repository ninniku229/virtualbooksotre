// 本の表紙画像を自サイト経由で返す小さな中継（3D表示のテクスチャはこの形でないと読み込めないため）。
// 楽天・openBD・Google ブックスの画像サーバー以外のURLは受け付けません。
const ALLOWED = new Set(['thumbnail.image.rakuten.co.jp', 'shop.r10s.jp', 'tshop.r10s.jp', 'cover.openbd.jp', 'books.google.com', 'books.googleusercontent.com']);

export default async function handler(req, res) {
  let u;
  try { u = new URL(String(req.query.u || '')); } catch { return res.status(400).send('bad url'); }
  if (u.protocol !== 'https:' || !ALLOWED.has(u.hostname)) return res.status(400).send('not allowed');
  const r = await fetch(u).catch(() => null);
  if (!r || !r.ok) return res.status(502).send('upstream error');
  if (!ALLOWED.has(new URL(r.url).hostname) && !new URL(r.url).hostname.endsWith('.googleusercontent.com')) return res.status(502).send('redirected elsewhere');
  const type = r.headers.get('content-type') || '';
  if (!type.startsWith('image/')) return res.status(502).send('not an image');
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > 1500000) return res.status(502).send('too large'); // 大きすぎる画像は中継しない（転送量の節約）
  res.setHeader('Content-Type', type);
  // 表紙は同じISBNなら変わらないので、ブラウザに1週間・VercelのCDNに30日おぼえてもらう（関数の呼び出しと転送量を減らす）
  res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=2592000, stale-while-revalidate=86400');
  res.send(buf);
}
