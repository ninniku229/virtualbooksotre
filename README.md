# こもれび書店（バーチャル本屋）

3階建ての明るい本屋を3Dで歩きながら本を選び、ネット書店で買えるWebサイトです。
棚の本は **楽天ブックスの売れ筋** を毎朝自動で取ってきて入れ替えます。3階はCDコーナーで、CDはAmazonのミュージック（CD）へリンクします。

## ファイルの場所

| ファイル | 中身 | よく触る？ |
|---|---|---|
| `js/config.js` | AmazonアソシエイトのトラッキングID、開示文 | たまに |
| `scripts/shelves.mjs` | **棚の種類**（楽天ブックスのジャンルID）、1棚の冊数 | 棚を変えたいとき |
| `data/books.js` | 棚に並ぶ本（毎朝自動で書き換わる） | 触らない |
| `data/ranking.js` | 売れ筋ランキング（毎朝自動で書き換わる） | 触らない |
| `scripts/update-books.mjs` | 楽天ブックスAPIから本を取ってくるプログラム | ほぼ触らない |
| `.github/workflows/update-books.yml` | 毎朝6時に上のプログラムを動かす設定 | ほぼ触らない |
| `api/cover.js` | 表紙画像を3D表示用に中継する小さなプログラム（Vercel上で動く） | 触らない |
| `index.html` / `js/app.js` | お店のページと3Dの本体 | ほぼ触らない |
| `data/pop.js` | 平台の本に立てる**店主の手書きPOP**のひとこと | よく触る |
| `data/mood.js` | 書店員の**気分診断**（気分の選択肢と、合う棚・本） | たまに |
| `data/tachiyomi-list.js` | **試し読みコーナー**に置く青空文庫の本 | たまに |
| `data/tachiyomi.js` | 試し読みの本文（自動で作られる。手で直さない） | 触らない |
| `data/cds.js` | **3FのCDコーナー**のCD（ジャンル・アルバム名・アーティスト・紹介文・ASIN）と試聴コーナーのおすすめ盤 | たまに |
| `js/cds.js` | 3FのCDコーナーのプログラム（ラック・試聴コーナーなど） | ほぼ触らない |
| `data/events.js` | **季節のイベント棚**の特集（期間・名前・並べる本・飾り） | 季節ごとに |
| `js/season.js` / `js/sound.js` / `js/share.js` | 季節の棚・BGMと環境音・SNSシェアのプログラム | ほぼ触らない |
| `js/extras.js` | 試し読み・気分診断・POPのプログラム | ほぼ触らない |
| `about.html` | このサイトについて・プライバシーポリシー | 連絡先を書くとき |

## 毎日の自動入れ替えを動かすための設定（最初に1回）

GitHubのこのリポジトリで **Settings → Secrets and variables → Actions** を開きます。

1. 「Secrets」タブで「New repository secret」を3回押して、次の3つを登録
   - `RAKUTEN_APP_ID` … 楽天ウェブサービスのアプリID
   - `RAKUTEN_ACCESS_KEY` … 楽天ウェブサービスのアクセスキー
   - `RAKUTEN_AFFILIATE_ID` … 楽天アフィリエイトID
2. 「Variables」タブで「New repository variable」を押して登録
   - `SITE_URL` … Vercelの公開URL（例: `https://xxxx.vercel.app`。楽天ウェブサービスに登録したURLと同じもの）
3. **Actions** タブ →「売れ筋の本を毎日入れ替え」→「Run workflow」で1回手動で動かす

成功すると `data/books.js` が楽天ブックスの本に変わり、Vercelが自動で公開し直します。以後は毎朝6時（日本時間）に自動で動きます。
失敗したときは Actions タブの赤い×を開くと理由が日本語で出ます。

## よくある更新

- **POPを書く**: `data/pop.js` に `'タイトル': 'ひとこと',` を足す。その本が平台にあると、本の前に手書き風のカードが立ちます（棚は毎朝入れ替わるので、売れ筋に入っている本のタイトルで書く）。
- **試し読みの本を足す**: `data/tachiyomi-list.js` に `{ title: '作品名', author: '著者名' },` を足して保存。GitHub Actions が青空文庫から冒頭の本文を取ってきて `data/tachiyomi.js` を作り直します（数分）。
- **棚の種類を変える**: `scripts/shelves.mjs` のジャンルを書き換える。次の朝の入れ替えから反映されます。
- **CDを足す・入れ替える**: `data/cds.js` に `{ title: 'アルバム名', artist: 'アーティスト', desc: '...', asin: '' },` を足す。`asin` が空ならAmazonのミュージック（CD）の検索結果へリンクします。試聴コーナーに並べる盤は同じファイルの `SHOP_CD_PICKS`（タイトルを完全一致で）。
- **季節の特集を変える**: `data/events.js` の期間や本を書き換える。別の季節の見た目は、URLの最後に `?season=10-20` のように付けて確認できます。

## 売っている場所のルール

- 楽天のデータで並べた本は、楽天の規約により **楽天ブックス（楽天アフィリエイト）** にリンクします。
- 検索端末で「店にない本」を探すときは、楽天ブックスとAmazon（Kindle）の両方の検索を出します。
- Amazonの売れ筋・表紙を使うには Amazon の Creators API が必要で、紹介売上の実績が条件です。条件を満たしたら Amazon にも広げる予定です。

## 手元で確認する

```sh
python3 -m http.server 8000
# → http://localhost:8000 を開く（表紙を3Dに貼る機能だけはVercel上でしか動きません）
```

## 公開（Vercel）

Vercel にこのリポジトリを Import して「Deploy」するだけです（設定変更なし）。`main` に変更が入るたびに自動で公開し直されます。
