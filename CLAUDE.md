# こもれび書店 — Claude Code 向けメモ

- ビルド不要の静的サイト（three.js r128 を CDN から読み込み）＋ Vercel Function 1つ（`api/cover.js`、楽天の表紙画像を同一オリジンで中継しWebGLテクスチャに使う）。Vercel で `main` を自動公開。
- 棚データは `data/books.js`（`window.SHOP_SOURCE`, `window.SHOP_BOOKS`）と `data/ranking.js`（`window.SHOP_RANKING`、本オブジェクトの配列。旧形式のタイトル文字列も可）。GitHub Actions（`.github/workflows/update-books.yml`、毎朝6時JST）が `scripts/update-books.mjs` で楽天ブックス書籍検索API（sort=sales）から生成してコミットする。手で編集しない。棚の種類は `scripts/shelves.mjs`。
- 楽天ウェブサービス規約: 楽天データで並べた本の収益化は楽天アフィリエイトのみ（Amazonリンクを付けない）。クレジット「Supported by Rakuten Developers」を表示し続ける。APIキーはGitHub Secretsにだけ置き、リポジトリに書かない。
- アソシエイトIDは `js/config.js` の `associateTag` の1か所だけ。
- 全アフィリエイトリンクに `rel="sponsored"` と開示文を保つ。ランキングは楽天データのときだけ「売れ筋」と表示し、手入力のときは「店主おすすめ」と表示する。
- 試し読み・気分診断・POPは `js/extras.js`（`app.js` の `window.KOMOREBI` フック経由）。データは `data/pop.js` / `data/mood.js` / `data/tachiyomi-list.js`。`data/tachiyomi.js` は Actions（update-tachiyomi.yml）が青空文庫から自動生成するので手で直さない。試し読み本文は著作権の切れた青空文庫作品だけにする。
- ほかのお客さんの表示は `js/visitors.js`（`window.SHOP3D` フック経由、Ably）。鍵は Vercel の環境変数 `ABLY_API_KEY` だけに置き、ブラウザには `api/visitors-token.js` の短時間トークンだけを渡す。送るのは位置と向きのみ（名前・チャット・保存なし）。設定手順は `SETUP-visitors.md`。
- 季節の棚 `js/season.js`（`data/events.js`、`?season=MM-DD` で確認）、BGM・環境音 `js/sound.js`（Web Audioで生成。録音素材は使わない）、SNSシェア `js/share.js`（`?book=タイトル` で本を開く）。どれも `window.KOMOREBI` フック経由。
- 手に取った本の共有も `js/visitors.js`（Ablyで本のタイトルだけ送る。店内の本と一致したときだけ表示）。「今日のお店」は `js/stats.js` + `api/stats.js`（Upstash Redis。環境変数 KV_REST_API_URL / KV_REST_API_TOKEN、未設定ならボタン非表示）。
- 平台の本とPOPの店主設定は `data/hiraoki.js`（空ならapp.jsの決まった本＝今のまま）。店主は `hiraoki.html` で選んで文章を貼る。`?hiraoki=preview` で下書き確認。平台の名前と冊数を変えたら hiraoki.html の TABLES も直す。
- 3F（CDコーナー）: 床・壁・2F→3F階段は `app.js`（F3=9、階段の穴 x8〜10・z-3〜6、`lvOf()` で階を判定、RAMPSの7番目は下端の高さ）。中身は `js/cds.js` + `data/cds.js`（`kind:'cd'` でパネル文言とリンク先がAmazonミュージック検索 `i=popular` に切り替わる）。ジャケットは自動生成のイメージで、実物のジャケット画像は使わない。
- オーナーは日本語話者で非エンジニア寄り。変更内容は日本語で短く説明する。
- 無料枠ガード: 上限は `api/_lib.js` の `LIMITS` に集約（Ably月400人・月350万/日12万メッセージ・1部屋12人×20部屋、Upstash 1日1万コマンド。しおりは別に1日4000）。Upstash呼び出しは必ず `_lib.js` の `redis()` を通して日次の予算に数える。上限時はブラウザが「ひとり見学」になる。オーナーは「絶対に無料枠を超えたくない」方針。
