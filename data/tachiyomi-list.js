// 試し読みコーナーに置く本（青空文庫の作品）
// ここに本を足して GitHub に保存すると、自動で青空文庫から冒頭の本文を取ってきて data/tachiyomi.js を作り直します。
//   title:  青空文庫での作品名（前方一致でも探します。例: '半七捕物帳' → 「半七捕物帳 お文の魂」など）
//   author: 著者名（青空文庫での表記。姓と名のあいだの空白はなくてOK）
//   shop:   （任意）店の棚でのタイトルが青空文庫と違うときに書きます
//   card:   （任意）うまく見つからないときは、青空文庫の図書カードのURLを直接書けます
window.SHOP_TACHIYOMI_LIST = [
  { title: '吾輩は猫である', author: '夏目漱石' },
  { title: 'こころ', author: '夏目漱石' },
  { title: '羅生門', author: '芥川龍之介' },
  { title: '人間失格', author: '太宰治' },
  { title: '走れメロス', author: '太宰治' },
  { title: '舞姫', author: '森鴎外' },
  { title: '山月記', author: '中島敦' },
  { title: '檸檬', author: '梶井基次郎' },
  { title: 'たけくらべ', author: '樋口一葉' },
  { title: '銀河鉄道の夜', author: '宮沢賢治' },
  { title: '注文の多い料理店', author: '宮沢賢治' },
  { title: '風の又三郎', author: '宮沢賢治' },
  { title: 'ごん狐', author: '新美南吉' },
  { title: '手袋を買いに', author: '新美南吉' },
  { title: '蜘蛛の糸', author: '芥川龍之介' },
  { title: '杜子春', author: '芥川龍之介' },
  { title: '赤い蝋燭と人魚', author: '小川未明' },
  { title: 'D坂の殺人事件', author: '江戸川乱歩' },
  { title: '人間椅子', author: '江戸川乱歩' },
  { title: '二銭銅貨', author: '江戸川乱歩' },
  { title: '心理試験', author: '江戸川乱歩' },
  { title: 'ドグラ・マグラ', author: '夢野久作' },
  { title: '半七捕物帳', author: '岡本綺堂' },
  { title: '高野聖', author: '泉鏡花' },
  { title: '春と修羅', author: '宮沢賢治' },
  { title: '山羊の歌', author: '中原中也' },
  { title: '月に吠える', author: '萩原朔太郎' },
  { title: '一握の砂', author: '石川啄木' },
  { title: 'みだれ髪', author: '与謝野晶子' },
  { title: '方丈記', author: '鴨長明' },
  { title: '柿の種', author: '寺田寅彦' },
  { title: '茶の本', author: '岡倉天心' },
  { title: '学問のすすめ', author: '福沢諭吉', shop: '学問のすゝめ' },
];
