// 棚の設定: 楽天ブックスのジャンルIDごとに、売れている順で本を取ってきます。
// ジャンルIDは楽天ブックスジャンル検索APIで確認できます（001 = 本 全体）。
// name は店内の棚の看板に出る名前です。
export const SHELVES = [
  { name: '小説・エッセイ', genreId: '001004' },
  { name: 'コミック',       genreId: '001001' },
  { name: 'ビジネス・経済', genreId: '001006' },
  { name: '人文・思想・社会', genreId: '001008' },
  { name: '絵本・児童書',   genreId: '001003' },
];
export const BOOKS_PER_SHELF = 24; // 1棚あたりの冊数（最大30）
export const RANKING_GENRE = '001'; // ランキングボードに使うジャンル（001 = 本 全体）
export const RANKING_SIZE = 10;
