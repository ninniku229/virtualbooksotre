// 棚の設定。店にはあわせて約1000冊を、重複なしで並べます（小さな店の棚は約150段＝1段に6〜7冊の面陳）。
// 冊数を増やすときは count を増やすだけ（1段に並ぶ冊数が増え、面陳から背表紙の並びに自動で変わります）。

// 楽天モード: 楽天ブックスのジャンルIDごとに、売れている順で count 冊まで取ってきます（1ジャンル最大3000冊）。
// ジャンルIDは楽天ブックスジャンル検索APIで確認できます（001 = 本 全体）。name は店内の棚の看板に出る名前です。
export const SHELVES = [
  { name: '小説・エッセイ',   genreId: '001004', count: 260 },
  { name: 'コミック',         genreId: '001001', count: 200 },
  { name: 'ビジネス・経済',   genreId: '001006', count: 170 },
  { name: '人文・思想・社会', genreId: '001008', count: 180 },
  { name: '絵本・児童書',     genreId: '001003', count: 190 },
];
export const RANKING_GENRE = '001'; // ランキングボードに使うジャンル（001 = 本 全体）
export const RANKING_SIZE = 10;

// 話題の本モード: data/picks.json の本を先に並べ、足りない分を openBD の新刊（表紙のある本）で埋めます。
// 新刊はCコード（書籍の分類コード）で棚を決めます。
export const PICKS_SHELVES = [
  { name: '小説・エッセイ',   count: 300 },
  { name: 'ビジネス・経済',   count: 170 },
  { name: '人文・思想・社会', count: 180 },
  { name: '絵本・児童書',     count: 170 },
  { name: '暮らし・実用',     count: 180 },
];
// Cコード（4けた: 対象・形態・内容2けた）から棚を決める。null は並べない（コミック・専門書・学習参考書など）
export function shelfOfCcode(c) {
  if (!/^\d{4}$/.test(c || '')) return null;
  const target = c[0], form = c[1], n = +c.slice(2);
  if (form === '9' || '3679'.includes(target)) return null;
  if (target === '8' || form === '7') return '絵本・児童書';
  if (n >= 90) return '小説・エッセイ';
  if (n === 33 || n === 34) return 'ビジネス・経済';
  if (n === 26 || n === 47 || (n >= 75 && n <= 77)) return '暮らし・実用';
  if (n >= 10 && n < 40) return '人文・思想・社会';
  return null;
}
