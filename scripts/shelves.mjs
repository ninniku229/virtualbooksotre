// 棚の設定。2026-12-07からはスワイプ版のため約2000冊（3Dのお店 shop.html は以前どおり約1000冊ぶんの棚に並べる）。以前は約1000冊を、重複なしで並べます（小さな店の棚は約150段＝1段に6〜7冊の面陳）。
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
// 新刊はCコード（書籍の分類コード）で棚を決めます。大きな書店の売場の分け方を参考に、小さな店でも探しやすい17の棚に分けています。
// 並び順は店内の棚の順番（入口から見て左の壁 → 奥の壁 → 右の壁 → 島の棚）。
export const PICKS_SHELVES = [
  { name: '日本の小説',         count: 220 },
  { name: '海外の小説',         count: 100 },
  { name: 'エッセイ・詩歌',     count: 90 },
  { name: '文庫',               count: 180 },
  { name: '新書',               count: 110 },
  { name: 'マンガ',             count: 200 },
  { name: 'ビジネス・経済',     count: 130 },
  { name: '自己啓発・心理',     count: 90 },
  { name: '人文・思想・宗教',   count: 90 },
  { name: '歴史・地理',         count: 100 },
  { name: '社会・政治・法律',   count: 90 },
  { name: '科学・医学',         count: 100 },
  { name: 'コンピュータ・IT',   count: 60 },
  { name: '芸術・エンタメ',     count: 90 },
  { name: '暮らし・料理',       count: 100 },
  { name: '趣味・旅・スポーツ', count: 90 },
  { name: '語学',               count: 50 },
  { name: '絵本・児童書',       count: 110 },
];
// Cコード（4けた: 対象・形態・内容2けた）から棚を決める。null は並べない（学習参考書・雑誌扱いの雑誌など）
// 2026-12-07: スワイプ版で本の種類を増やすため、コミック（形態9）を「マンガ」に、専門書も各ジャンルに入れるようにした
//   対象 0一般 1教養 2実用 3専門 5婦人 6・7学参 8児童 9雑誌扱い ／ 形態 0単行本 1文庫 2新書 4ムック 7絵本 9コミック
export function shelfOfCcode(c) {
  if (!/^\d{4}$/.test(c || '')) return null;
  const target = c[0], form = c[1], n = +c.slice(2);
  const tech = n === 4 || (n >= 50 && n <= 58); // 情報科学・工学
  if (form === '9' || n === 79) return 'マンガ'; // コミック（雑誌扱いのコミックスも）
  if ('67'.includes(target) || target === '9') return null; // 学習参考書・雑誌扱い
  if (target === '8' || form === '7') return '絵本・児童書';
  if (form === '1') return '文庫';
  if (form === '2') return '新書';
  if (n === 93) return '日本の小説';
  if (n === 97 || n === 98) return '海外の小説';
  if (n >= 90) return 'エッセイ・詩歌';
  if (n >= 80 && n <= 89) return '語学';
  if (n === 77 || (n === 47 && target === '2')) return '暮らし・料理';
  if (n === 26 || n === 75 || n === 76) return '趣味・旅・スポーツ';
  if (n >= 70 && n <= 74) return '芸術・エンタメ';
  if (tech) return 'コンピュータ・IT';
  if (n >= 40 && n <= 47) return '科学・医学';
  if (n === 33 || n === 34 || n === 60 || n === 63) return 'ビジネス・経済';
  if (n === 11 || n === 12) return '自己啓発・心理';
  if (n === 10 || (n >= 14 && n <= 16)) return '人文・思想・宗教';
  if (n >= 20 && n <= 25) return '歴史・地理';
  if (n === 30 || n === 31 || n === 32 || n === 36 || n === 37 || n === 39) return '社会・政治・法律';
  return null;
}
