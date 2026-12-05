// こもれび書店 3F「CDコーナー」のCDのデータ
// 棚（ジャンル）ごとにCDを並べます。
//   title: アルバム名 / artist: アーティスト（作曲家）/ desc: 店主の紹介文
//   asin:  （任意）AmazonのASIN。入れると商品ページへ直接リンクします。
//          空のときは「アルバム名 アーティスト」でAmazonのミュージック（CD）を検索するリンクになります。
// ジャケットは店内で自動で描いたイメージです（実際のジャケット画像は使っていません）。
window.SHOP_CDS = {
  'ジャズ': [
    { title: 'Kind of Blue', artist: 'Miles Davis', desc: '1959年録音。静かで深い、モード・ジャズの代表的な一枚。', asin: '' },
    { title: 'Waltz for Debby', artist: 'Bill Evans Trio', desc: 'ニューヨークのジャズクラブで録られた、ピアノ・トリオのライヴ盤。', asin: '' },
    { title: 'Time Out', artist: 'The Dave Brubeck Quartet', desc: '「テイク・ファイヴ」を収めた、変拍子が心地よい名盤。', asin: '' },
    { title: 'Blue Train', artist: 'John Coltrane', desc: '力強いテナー・サックスが鳴る、コルトレーンの初期の代表作。', asin: '' },
    { title: 'Somethin\' Else', artist: 'Cannonball Adderley', desc: '「枯葉」の演奏で知られる、夜にかけたくなる一枚。', asin: '' },
    { title: 'Saxophone Colossus', artist: 'Sonny Rollins', desc: '明るい「セント・トーマス」から始まる、ロリンズの代表作。', asin: '' },
    { title: 'Getz/Gilberto', artist: 'Stan Getz & João Gilberto', desc: '「イパネマの娘」を収めた、ジャズとボサノヴァの出会い。', asin: '' },
    { title: 'Moanin\'', artist: 'Art Blakey & The Jazz Messengers', desc: 'タイトル曲のメロディが耳に残る、ハード・バップの定番。', asin: '' },
  ],
  'クラシック': [
    { title: 'バッハ：ゴルトベルク変奏曲', artist: 'グレン・グールド', desc: 'ひとつの主題が30の変奏をへて戻ってくる。グールドの代表的な録音。', asin: '' },
    { title: 'ベートーヴェン：交響曲第9番「合唱」', artist: 'ベートーヴェン', desc: '年末の定番「第九」。最後の楽章の合唱は一度は全曲で。', asin: '' },
    { title: 'ドビュッシー：月の光（ピアノ作品集）', artist: 'ドビュッシー', desc: '光や水を音で描いたような、やわらかなピアノ曲たち。', asin: '' },
    { title: 'ショパン：ノクターン集', artist: 'ショパン', desc: '夜想曲。眠る前の読書のおともに。', asin: '' },
    { title: 'サティ：ジムノペディ（ピアノ作品集）', artist: 'サティ', desc: 'ゆっくり、ぽつりぽつりと鳴るピアノ。本のじゃまをしない音楽。', asin: '' },
    { title: 'ヴィヴァルディ：四季', artist: 'ヴィヴァルディ', desc: '春・夏・秋・冬を描いたヴァイオリン協奏曲。', asin: '' },
    { title: 'ホルスト：組曲「惑星」', artist: 'ホルスト', desc: '火星から海王星まで、7つの星をめぐる管弦楽曲。「木星」が有名。', asin: '' },
  ],
  '邦楽・シティポップ': [
    { title: 'A LONG VACATION', artist: '大滝詠一', desc: '1981年。夏の光のようなポップスがつまった名盤。', asin: '' },
    { title: 'FOR YOU', artist: '山下達郎', desc: '1982年。ドライブにも部屋にも合う、シティポップの代表作。', asin: '' },
    { title: 'VARIETY', artist: '竹内まりや', desc: '1984年。「プラスティック・ラブ」を収めたアルバム。', asin: '' },
    { title: 'SUNSHOWER', artist: '大貫妙子', desc: '1977年。都会的で軽やかなサウンドが、いまも新しい。', asin: '' },
    { title: '風街ろまん', artist: 'はっぴいえんど', desc: '1971年。日本語のロックのはじまりと言われる一枚。', asin: '' },
    { title: 'ひこうき雲', artist: '荒井由実', desc: '1973年のデビュー・アルバム。', asin: '' },
    { title: 'HOSONO HOUSE', artist: '細野晴臣', desc: '1973年。自宅で録音された、あたたかい手ざわりのソロ作。', asin: '' },
    { title: 'SOLID STATE SURVIVOR', artist: 'YELLOW MAGIC ORCHESTRA', desc: '1979年。「ライディーン」を収めたテクノポップの名盤。', asin: '' },
  ],
  '洋楽': [
    { title: 'Abbey Road', artist: 'The Beatles', desc: '1969年。横断歩道のジャケットで知られる、ビートルズ後期の傑作。', asin: '' },
    { title: 'Tapestry', artist: 'Carole King', desc: '邦題「つづれおり」。ピアノと歌のシンプルな名盤。', asin: '' },
    { title: 'Bridge Over Troubled Water', artist: 'Simon & Garfunkel', desc: '邦題「明日に架ける橋」。ふたりのハーモニーの到達点。', asin: '' },
    { title: 'Pet Sounds', artist: 'The Beach Boys', desc: '1966年。重ねられた音とコーラスが美しい一枚。', asin: '' },
    { title: 'Songs in the Key of Life', artist: 'Stevie Wonder', desc: '1976年。たっぷりの名曲が入った大作。', asin: '' },
    { title: 'Rumours', artist: 'Fleetwood Mac', desc: '1977年。耳なじみのいいメロディが続くロックの名盤。', asin: '' },
    { title: 'Blue', artist: 'Joni Mitchell', desc: '1971年。ギターとピアノと声だけの、親密な歌。', asin: '' },
    { title: 'Come Away with Me', artist: 'Norah Jones', desc: '2002年。やさしい歌声とピアノ。休日の朝に。', asin: '' },
  ],
  'サントラ・環境音楽': [
    { title: 'Ambient 1: Music for Airports', artist: 'Brian Eno', desc: '1978年。「環境音楽（アンビエント）」という言葉を広めた作品。', asin: '' },
    { title: 'Discreet Music', artist: 'Brian Eno', desc: '1975年。小さな音でずっと流しておきたい、静かな音楽。', asin: '' },
    { title: 'Music for Nine Post Cards', artist: '吉村弘', desc: '1982年。日本の環境音楽を代表する、やさしい音の絵はがき。', asin: '' },
    { title: '戦場のメリークリスマス', artist: '坂本龍一', desc: '1983年の映画のサウンドトラック。冬になると聴きたくなる。', asin: '' },
    { title: 'async', artist: '坂本龍一', desc: '2017年。音そのものに耳をすますような、静かなアルバム。', asin: '' },
    { title: 'となりのトトロ サウンドトラック集', artist: '久石譲', desc: '1988年の映画の音楽。子どもも大人も口ずさめる。', asin: '' },
    { title: '天空の城ラピュタ サウンドトラック 飛行石の謎', artist: '久石譲', desc: '1986年の映画の音楽。冒険のはじまりの気分に。', asin: '' },
  ],
};

// 試聴コーナーに並べる「店主のおすすめ盤」（上の title と完全一致させる）。売上の順位ではありません。
window.SHOP_CD_PICKS = ['Kind of Blue', 'A LONG VACATION', 'Tapestry', 'サティ：ジムノペディ（ピアノ作品集）', 'Music for Nine Post Cards', 'Waltz for Debby'];
