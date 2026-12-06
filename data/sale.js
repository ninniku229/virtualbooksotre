// Kindleセール・新刊の平台（入口を入って右手、カフェの手前）
// ここを書き換えると、平台と一覧の中身が変わります。日付は日本時間で判定し、期間が過ぎたものは自動で外れます。
//
// ■ events: セール会場（Amazonのセールのページ）
//   name:  セールの名前 / url: Amazonの会場ページのURL（tag= は付けなくてOK。アソシエイトIDは自動で付きます）
//   from / until: 期間（'2026-12-07' のように 年-月-日。省略すると、いつでも表示）
//   note:  ひとこと
//
// ■ books: 店主が選んだセール中の本（平台に表紙を置きます。6冊まで）
//   title / author: タイトルと著者 / asin: AmazonのASIN（商品ページに直接リンク）
//   until: セールの終わりの日（過ぎたら平台から外れます）/ sale: どのセールか（一覧に出ます）
//   comment: 店主のひとこと（自分の言葉で書いてください。Amazonの規約で、紹介だけでなく独自のコメントが必要です）
//   ※ 価格は書かないでください（Amazonの価格はすぐ変わるため、規約上もAmazonのページで見てもらいます）
//
// ■ newGenres: 「新着Kindle本」コーナーのジャンル（Kindleストアをその言葉で新しい順に検索します）
window.SHOP_SALE = {
  events: [
    { name: 'Kindle本 冬のビッグセール', url: 'https://www.amazon.co.jp/b?node=224491425051', until: '2026-12-07', note: '4万冊以上が最大50%オフ。' },
    { name: 'Kindle本 月替わりセール', url: 'https://www.amazon.co.jp/b?node=3550442051', note: '毎月はじめに入れ替わる、ひと月だけのセール。' },
  ],
  books: [
    { title: 'Premiere Pro よくばり入門 改訂3版', author: '', asin: 'B0FW4DCPQ6', until: '2026-12-07', sale: 'Kindle本 冬のビッグセール',
      comment: '動画編集をはじめたい人の一冊目に。年末の思い出動画づくりに間に合います。' },
    { title: '見てわかる Unity 6 超入門', author: '', asin: 'B0DYCDQX3F', until: '2026-12-07', sale: 'Kindle本 冬のビッグセール',
      comment: '冬休みにゲームを一本作ってみる、という目標にぴったり。' },
    { title: 'もっとリアルなCGを作るためのBlenderステップアップ入門', author: '', asin: 'B0GQR39X85', until: '2026-12-07', sale: 'Kindle本 冬のビッグセール',
      comment: '基本はさわった人の次の一歩に。この店のような3Dの空間づくりにも。' },
    { title: 'Gemini、NotebookLM、AI Studioで効率化 Google AI仕事術', author: '', asin: 'B0FYB68KKW', until: '2026-12-07', sale: 'Kindle本 冬のビッグセール',
      comment: 'AIを仕事でどう使うか、具体例で知りたい人に。' },
  ],
  newGenres: ['小説', 'ミステリー', 'ビジネス', 'マンガ', 'ライトノベル', 'エッセイ', '絵本'],
};
