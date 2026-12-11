// イントロ選曲（music.html）の「種」リスト。
// ジャンルごとにアーティスト名を並べるだけ。曲の情報と試聴は、ページを開いた人のブラウザが
// その場で iTunes Search API（無料・キー不要）から取ってくる。音声ファイルはリポジトリに置かない（Appleの規約でストリーミングのみ）。
// ここを書き換えれば、出てくる曲の顔ぶれが変わる。ジャンル名は画面にそのまま出る。
window.MUSIC_SEEDS = [
  {genre: '邦ロック', color: '#8a3b2a', artists: ['サカナクション', 'ASIAN KUNG-FU GENERATION', 'くるり', 'NUMBER GIRL', 'King Gnu', 'ヨルシカ', 'マカロニえんぴつ', 'Suchmos', 'the band apart', 'ずっと真夜中でいいのに。']},
  {genre: 'J-POP', color: '#b0586e', artists: ['宇多田ヒカル', '椎名林檎', '星野源', 'Official髭男dism', 'あいみょん', 'YOASOBI', '藤井風', 'Vaundy', '米津玄師', 'Mrs. GREEN APPLE']},
  {genre: 'シティポップ', color: '#3f6f8f', artists: ['山下達郎', '竹内まりや', '大貫妙子', '杏里', '角松敏生', '松原みき', '吉田美奈子', '大滝詠一', '寺尾聰', '一十三十一']},
  {genre: 'アジアのインディー', color: '#4f7a4a', artists: ['Ngọt', 'Sunset Rollercoaster', 'HYUKOH', 'Phum Viphurit', 'The Panturas', 'Elephant Gym', 'No Party For Cao Dong', 'Se So Neon', 'Tilly Birds', 'Cá Hồi Hoang']},
  {genre: '洋楽ロック', color: '#5a4a7a', artists: ['Arctic Monkeys', 'The Strokes', 'Radiohead', 'Oasis', 'Tame Impala', 'Red Hot Chili Peppers', 'Foo Fighters', 'The 1975', 'Vampire Weekend', 'Phoenix']},
  {genre: 'ヒップホップ', color: '#7a5a28', artists: ['Creepy Nuts', 'PUNPEE', 'Awich', 'BAD HOP', 'Kendrick Lamar', 'Tyler, The Creator', 'Frank Ocean', 'Anderson .Paak', 'Chance the Rapper', 'Mac Miller']},
  {genre: 'エレクトロ・ハイパーポップ', color: '#2f7a7a', artists: ['100 gecs', 'Porter Robinson', 'Daft Punk', 'PinkPantheress', 'Charli xcx', 'tofubeats', 'Madeon', 'Fred again..', 'capsule', '長谷川白紙']},
];
