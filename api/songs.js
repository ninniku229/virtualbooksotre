// イントロ選曲（music.html）用: 1組のアーティストの曲（試聴URLつき）を iTunes Search API から取って返す小さな中継。
// ブラウザから iTunes を直接呼ぶと届かない端末があるため、自サイト経由にしている。
// data/music-seeds.json にあるアーティスト名しか受け付けない（何でも検索できる中継にしないため）。
// 返すのは曲の情報だけで、音声は中継も保存もしない（Appleの規約: 試聴はストリーミングのみ）。
// 同じアーティストの結果は VercelのCDNに1日おぼえてもらい、関数の呼び出しと iTunes への問い合わせ（約20回/分の上限）を減らす。
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const SEEDS = require('../data/music-seeds.json');
const ARTISTS = new Set(SEEDS.flatMap(s => s.artists));

export default async function handler(req, res) {
  const artist = String(req.query.artist || '');
  if (!ARTISTS.has(artist)) { res.setHeader('Cache-Control', 'no-store'); return res.status(400).json({error: 'unknown artist'}); }
  const url = 'https://itunes.apple.com/search?' + new URLSearchParams({term: artist, country: 'JP', lang: 'ja_jp', media: 'music', entity: 'song', attribute: 'artistTerm', limit: '50'});
  let r = null, err = '';
  try { r = await fetch(url, {signal: AbortSignal.timeout(9000)}); } catch (e) { err = String(e && e.name || e); }
  if (!r || !r.ok) { res.setHeader('Cache-Control', 'no-store'); return res.status(502).json({error: r ? 'itunes ' + r.status : 'fetch ' + err}); }
  const data = await r.json().catch(() => null);
  if (!data || !Array.isArray(data.results)) { res.setHeader('Cache-Control', 'no-store'); return res.status(502).json({error: 'bad json'}); }
  const keep = ['kind', 'trackId', 'trackName', 'artistId', 'artistName', 'collectionName', 'previewUrl', 'trackViewUrl', 'artworkUrl100', 'releaseDate'];
  const results = data.results.filter(x => x && x.kind === 'song' && x.previewUrl).map(x => Object.fromEntries(keep.map(k => [k, x[k]])));
  res.setHeader('Cache-Control', results.length ? 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800' : 'public, s-maxage=600');
  res.status(200).json({results});
}
