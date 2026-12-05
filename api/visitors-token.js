// 「ほかのお客さんの表示」用の通行証（Ablyのトークンリクエスト）を発行する小さな窓口。
// Ablyの鍵は Vercel の環境変数 ABLY_API_KEY にだけ置き、ブラウザには渡しません。
// 通行証でできるのは、お店のチャンネルで位置を送る・受け取ることだけで、1時間で切れます。
import { createHmac, randomBytes } from 'node:crypto';

const CHANNEL = 'komorebi:shop';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const key = String(process.env.ABLY_API_KEY || '').trim();
  const i = key.indexOf(':');
  if (i < 1) return res.status(503).json({ error: 'not configured' });
  const id = String(req.query.id || '');
  if (!/^v[a-z0-9]{6,16}$/.test(id)) return res.status(400).json({ error: 'bad id' });

  const keyName = key.slice(0, i), secret = key.slice(i + 1);
  const t = {
    keyName,
    ttl: 60 * 60 * 1000,
    capability: JSON.stringify({ [CHANNEL]: ['presence', 'publish', 'subscribe'] }),
    clientId: id,
    timestamp: Date.now(),
    nonce: randomBytes(16).toString('hex'),
  };
  const text = [t.keyName, t.ttl, t.capability, t.clientId, t.timestamp, t.nonce].join('\n') + '\n';
  t.mac = createHmac('sha256', secret).update(text).digest('base64');
  res.status(200).json(t);
}
