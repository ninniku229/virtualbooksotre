# こもれび書店（バーチャル本屋）

2階建ての明るい本屋を3Dで歩きながら本を選び、AmazonのKindleストアで買えるWebサイトです。
ビルド不要の静的サイトなので、Vercel にこのリポジトリを読み込むだけで公開できます。

## ファイルの場所

| ファイル | 中身 | よく触る？ |
|---|---|---|
| `js/config.js` | **AmazonアソシエイトのトラッキングID**、開示文 | ID取得後に1回 |
| `data/books.js` | 棚に並ぶ本（ジャンル・タイトル・著者・紹介文・ASIN） | よく触る |
| `data/ranking.js` | 店主おすすめランキング（タイトルを上から順に） | よく触る |
| `data/pop.js` | 平台の本に立てる**店主の手書きPOP**のひとこと | よく触る |
| `data/mood.js` | 書店員の**気分診断**（気分の選択肢と、合う棚・本） | たまに |
| `data/tachiyomi-list.js` | **試し読みコーナー**に置く青空文庫の本 | たまに |
| `data/tachiyomi.js` | 試し読みの本文（自動で作られる。手で直さない） | 触らない |
| `data/events.js` | **季節のイベント棚**の特集（期間・名前・並べる本・飾り） | 季節ごとに |
| `js/season.js` / `js/sound.js` / `js/share.js` | 季節の棚・BGMと環境音・SNSシェアのプログラム | ほぼ触らない |
| `js/extras.js` | 試し読み・気分診断・POPのプログラム | ほぼ触らない |
| `index.html` | お店のページ（画面のレイアウト） | たまに |
| `js/app.js` | 3Dのお店の本体プログラム | ほぼ触らない |
| `about.html` | このサイトについて・プライバシーポリシー | 連絡先を書くとき |

## よくある更新

- **トラッキングIDを入れる**: `js/config.js` の `associateTag: ''` を `associateTag: 'yourid-22'` のように書き換える。店内のAmazonリンクすべてに付きます。
- **本を足す・入れ替える**: `data/books.js` に `{ title: '...', author: '...', desc: '...', asin: '' },` の行を足す。
  - `asin` を入れると商品ページへ直接リンク、空ならKindleストアの検索結果へリンクします。
- **ランキングを変える**: `data/ranking.js` のタイトルを並べ替える（`data/books.js` にある本のタイトルと完全一致させる）。
- **POPを書く**: `data/pop.js` に `'タイトル': 'ひとこと',` を足す。その本が平台にあると、本の前に手書き風のカードが立ちます。
- **試し読みの本を足す**: `data/tachiyomi-list.js` に `{ title: '作品名', author: '著者名' },` を足して保存。GitHub Actions が青空文庫から冒頭の本文を取ってきて `data/tachiyomi.js` を作り直します（数分）。
- **季節の特集を変える**: `data/events.js` の期間や本を書き換える。別の季節の見た目は、URLの最後に `?season=10-20` のように付けて確認できます。

GitHub上でファイルを開き、鉛筆マークで編集して保存（Commit）すると、Vercel が数十秒で自動的に反映します。
Claude Code に「ランキングを更新して」などと頼む運用もできます。

## 手元で確認する

```sh
python3 -m http.server 8000
# → http://localhost:8000 を開く
```

## 公開（Vercel）

1. https://vercel.com に GitHub アカウントでログイン
2. 「Add New… → Project」でこのリポジトリを Import
3. 設定は何も変えずに「Deploy」（Framework Preset: Other、ビルドコマンドなし）

以後は `main` ブランチに変更が入るたびに自動で公開し直されます。

## 注意

- 購入はすべてAmazonのサイトで行われます。このサイトは決済や個人情報を扱いません。
- 「店主おすすめランキング」は売上順位ではなく、店主が選んだ順位として表示しています。
