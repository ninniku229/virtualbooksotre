// 「ほかのお客さんの表示」の点検用。サーバーから実際にAblyへ通行証を出してもらい、結果だけを返します。
// 鍵や通行証そのものは返しません（Ablyの返事のうち、エラー内容と許可された操作の範囲だけ）。
import { createHmac, randomBytes } from 'node:crypto';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const raw = String(process.env.ABLY_API_KEY || '');
  const key = raw.trim();
  const shape = {
    length: raw.length,
    trimmedSpaces: raw !== key,
    hasQuotes: /["'“”]/.test(key),
    looksLikeAblyKey: /^[\w-]+\.[\w-]+:[^\s]+$/.test(key),
    // App ID はAblyの画面にも出る公開の番号なので、そのまま返して照合できるようにする
    appId: key.split('.')[0].slice(0, 12),
    keyIdHasUpper: /[A-Z]/.test((key.split('.')[1] || '').split(':')[0]),
    secretHasUpper: /[A-Z]/.test(key.split(':')[1] || ''),
  };
  const i = key.indexOf(':');
  if (i < 1) return res.status(200).json({ ok: false, step: 'key', shape });
  const keyName = key.slice(0, i), secret = key.slice(i + 1);
  const t = {
    keyName, ttl: 60000,
    capability: JSON.stringify({ 'komorebi:shop': ['presence', 'publish', 'subscribe'] }),
    clientId: 'vcheck' + randomBytes(3).toString('hex'),
    timestamp: Date.now(), nonce: randomBytes(16).toString('hex'),
  };
  t.mac = createHmac('sha256', secret).update([t.keyName, t.ttl, t.capability, t.clientId, t.timestamp, t.nonce].join('\n') + '\n').digest('base64');
  try {
    const r = await fetch('https://main.realtime.ably.net/keys/' + encodeURIComponent(keyName) + '/requestToken', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(t),
    });
    const j = await r.json().catch(() => ({}));
    const err = j.error || (r.ok ? null : j);
    res.status(200).json({
      ok: r.ok, step: 'ably', httpStatus: r.status, shape,
      grantedCapability: j.capability || null,
      error: err ? { code: err.code, statusCode: err.statusCode, message: err.message } : null,
    });
  } catch (e) {
    res.status(200).json({ ok: false, step: 'network', shape, error: String(e && e.message || e) });
  }
}
