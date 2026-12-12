// イントロ選曲（music.html）用: iTunes の曲（試聴URLつき）を取って返す小さな中継。
// ブラウザから iTunes を直接呼ぶと届かない端末があるため、自サイト経由にしている。
// 受け付けるのは2種類だけ（何でも検索できる中継にしないため）:
//   ?q=<ひらがな・カタカナ1文字 か 英小文字1〜2文字>  … ランダムな検索語で曲を最大200曲（曲をランダムに出すため）
//   ?artist=<数字のアーティストID>                      … そのアーティストの曲（おすすめ用）
// 返すのは曲の情報だけで、音声は中継も保存もしない（Appleの規約: 試聴はストリーミングのみ）。
// 同じ問い合わせの結果は VercelのCDNに1日おぼえてもらい、関数の呼び出しと iTunes への問い合わせ（約20回/分の上限）を減らす。
const TERM_RE = /^(?:[ぁ-ゖ]|[ァ-ヺ]|[a-z]{1,2})$/u;

export default async function handler(req, res) {
  const q = String(req.query.q || ''), artist = String(req.query.artist || '');
  const base = {country: 'JP', lang: 'ja_jp', media: 'music', entity: 'song'};
  let url;
  if (TERM_RE.test(q)) url = 'https://itunes.apple.com/search?' + new URLSearchParams({...base, term: q, limit: '200'});
  else if (/^\d{1,12}$/.test(artist)) url = 'https://itunes.apple.com/lookup?' + new URLSearchParams({...base, id: artist, limit: '50'});
  else { res.setHeader('Cache-Control', 'no-store'); return res.status(400).json({error: 'bad query'}); }
  let r = null, err = '';
  try { r = await fetch(url, {signal: AbortSignal.timeout(9000)}); } catch (e) { err = String(e && e.name || e); }
  if (!r || !r.ok) { res.setHeader('Cache-Control', 'no-store'); return res.status(502).json({error: r ? 'itunes ' + r.status : 'fetch ' + err}); }
  const data = await r.json().catch(() => null);
  if (!data || !Array.isArray(data.results)) { res.setHeader('Cache-Control', 'no-store'); return res.status(502).json({error: 'bad json'}); }
  const keep = ['kind', 'trackId', 'trackName', 'artistId', 'artistName', 'collectionName', 'primaryGenreName', 'previewUrl', 'trackViewUrl', 'artworkUrl100', 'releaseDate'];
  const results = data.results.filter(x => x && x.kind === 'song' && x.previewUrl).map(x => Object.fromEntries(keep.map(k => [k, x[k]])));
  res.setHeader('Cache-Control', results.length ? 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800' : 'public, s-maxage=600');
  res.status(200).json({results});
}
