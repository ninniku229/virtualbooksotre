# スワイプ書店（旧こもれび書店） — Claude Code 向けメモ

- 2026-12-07 からトップ（`index.html`）は**スワイプ版「スワイプ書店」**（2026-12-07にこもれび書店から改名）: 本を1冊ずつ「気になる(右)/いまいち(左)/すごく(上)」で振り分け、20冊（＋10冊ずつ追加可、5冊から途中結果）で好みの本をおすすめする。本体は `js/swipe.js`（ライブラリなし。ジャンルの好み＋タイトル・紹介文の2文字組の近さ＋著者で点数。記録は localStorage `komorebi-swipe` だけ）。データは `data/books.js` をそのまま使う。購入リンクは config.js のアソシエイトID付きAmazon（楽天データなら楽天）、`rel="sponsored"` と開示文を結果画面に表示。
- 以前の3Dのお店は `shop.html` に移した（リンクはしていない。以下の3D関係のメモはこのページの話）。

- ビルド不要の静的サイト（three.js r128 を CDN から読み込み）＋ Vercel Function 1つ（`api/cover.js`、楽天の表紙画像を同一オリジンで中継しWebGLテクスチャに使う）。Vercel で `main` を自動公開。
- 棚データは `data/books.js`（`window.SHOP_SOURCE`, `window.SHOP_BOOKS`）と `data/ranking.js`（`window.SHOP_RANKING`、本オブジェクトの配列。旧形式のタイトル文字列も可）。GitHub Actions（`.github/workflows/update-books.yml`、毎朝6時JSTと `data/picks.json` 変更時）が `scripts/update-books.mjs` で生成してコミットする。手で編集しない。楽天のSecretsがあれば楽天モード（書籍検索API sort=sales、棚は `scripts/shelves.mjs`）、なければ話題の本モード（`data/picks.json` のISBN→openBD＋Google ブックスで書誌・書影、Amazonへ ISBN-10 の /dp/ リンク。残りは openBD coverage の後ろから新刊を集めCコードで17の棚（日本の小説・海外の小説・エッセイ詩歌・文庫・新書・ビジネス・自己啓発・人文・歴史・社会・科学医学・IT・芸術・暮らし料理・趣味旅・語学・絵本児童書。大型書店の売場の粒度を参考）に分けて合計約1000冊、週1で作り直し `cache/filler.json`）。picks.json の shelves の名前も同じ17の名前にする。冊数は `scripts/shelves.mjs` の count。表紙の色は `cache/colors.json` にキャッシュ。
- 店内の棚は `js/app.js` の `allocateShelves()` が全段（約150段＝壁の5段棚20台＋島の3段棚18台）にジャンルと本を重複なく割り振る（平台の本 `TABLE_T` は除く。本が段数×5冊未満なら試作用に繰り返して埋める）。背表紙・面陳の絵は近くの表向きの段だけ `updateShelfRows()` で描き（ズーム中は見ている方向を優先し、見ている段は高解像度）、遠くはジャンル共通の絵。本の段は MeshBasicMaterial（暗い店でも表紙がはっきり見える）。表紙は cover.openbd.jp は直接、それ以外は `/api/cover` 経由（CDN 30日キャッシュ）。
- 話題の本リスト `data/picks.json` は毎週Claudeが見直す: 公開ベストセラー情報（トーハン週間/年間など）を参考に選び、ISBN-13（チェックディジット必須）・タイトル・著者・店主自身の言葉のひとこと（desc、事実に反しない短文）を書く。宗教団体系の出版物や写真集・家計簿などは棚の趣旨に合わせて外してよい。表示上は「店主が選んだ話題の本」で、公式ランキングの転載ではない。
- 楽天ウェブサービス規約: 楽天データで並べた本の収益化は楽天アフィリエイトのみ（Amazonリンクを付けない）。クレジット「Supported by Rakuten Developers」を表示し続ける。APIキーはGitHub Secretsにだけ置き、リポジトリに書かない。
- アソシエイトIDは `js/config.js` の `associateTag` の1か所だけ。
- 全アフィリエイトリンクに `rel="sponsored"` と開示文を保つ。ランキングは楽天データのときだけ「売れ筋」と表示し、手入力のときは「店主おすすめ」と表示する。
- 試し読み・気分診断・POPは `js/extras.js`（`app.js` の `window.KOMOREBI` フック経由）。データは `data/pop.js` / `data/mood.js` / `data/tachiyomi-list.js`。`data/tachiyomi.js` は Actions（update-tachiyomi.yml）が青空文庫から自動生成するので手で直さない。試し読み本文は著作権の切れた青空文庫作品だけにする。
- ほかのお客さんの表示は `js/visitors.js`（`window.SHOP3D` フック経由、Ably）。鍵は Vercel の環境変数 `ABLY_API_KEY` だけに置き、ブラウザには `api/visitors-token.js` の短時間トークンだけを渡す。送るのは位置と向きのみ（名前・チャット・保存なし）。設定手順は `SETUP-visitors.md`。
- 季節の棚 `js/season.js`（`data/events.js`、`?season=MM-DD` で確認）、BGM・環境音 `js/sound.js`（Web Audioで生成。録音素材は使わない）、SNSシェア `js/share.js`（`?book=タイトル` で本を開く）。どれも `window.KOMOREBI` フック経由。
- 手に取った本の共有も `js/visitors.js`（Ablyで本のタイトルだけ送る。店内の本と一致したときだけ表示）。「今日のお店」は `js/stats.js` + `api/stats.js`（Upstash Redis。環境変数 KV_REST_API_URL / KV_REST_API_TOKEN、未設定ならボタン非表示）。
- 平台の本とPOPの店主設定は `data/hiraoki.js`（空ならapp.jsの決まった本＝今のまま）。店主は `hiraoki.html` で選んで文章を貼る。`?hiraoki=preview` で下書き確認。平台は「おすすめの平台」1つ（古い「ラウンジの平台」の設定も読む）。名前と冊数を変えたら hiraoki.html の TABLES も直す。
- 店はワンフロアの小さな純喫茶風（x-7〜7・z-9〜9、天井3.3m、入口は南。2F・3F・探検の部屋は2026-12に廃止。FH/F3/H3 は互換のため名前だけ残す）。平積みは3台だけ: おすすめの平台（app.js、hiraoki）・セール（sale.js）・CD（cds.js）。置き場所は `app.js` の `PLACES`（季節の飾り棚・試し読みコーナー・レコードプレーヤーも）で、各JSは `A.PLACES` を見る。平台を増やさない（オーナーの希望）。
- ズーム: PCはホイール/トラックパッドのピンチ/＋−キー、スマホは2本指ピンチ、右の＋−ボタン（`app.js` の `setZoom`、画角を狭める。最大4倍。`goShelf`/入口へで戻る）。
- CD: `js/cds.js` + `data/cds.js`（`kind:'cd'` でパネル文言とリンク先がAmazonミュージック検索 `i=popular` に切り替わる）。ジャケットは自動生成のイメージで、実物のジャケット画像は使わない。
- オーナーは日本語話者で非エンジニア寄り。変更内容は日本語で短く説明する。
- 無料枠ガード: 上限は `api/_lib.js` の `LIMITS` に集約（Ably月400人・月350万/日12万メッセージ・1部屋12人×20部屋、Upstash 1日1万コマンド）。しおり機能は2026-12に廃止（重さ対策・オーナー了承）。Upstash呼び出しは必ず `_lib.js` の `redis()` を通して日次の予算に数える。上限時はブラウザが「ひとり見学」になる。オーナーは「絶対に無料枠を超えたくない」方針。
- スマホ表示は `css/mobile.css`（index.html の最後で読み、各JSが足したCSSより優先）。縦向き600px以下は店名+フロアの1段目、右上ボタンは2段目から折り返し。スマホは真ん中の印を本に向けるとタイトル表示（app.js `aimCheck`）、タップは周囲24pxまで拾う（`pickNear`）、縦長は画角58。
- Kindleセール・新刊の平台は `js/sale.js` + `data/sale.js`（平積み②、真ん中の平台の左。PLACES.sale）。セール会場・店主が選んだセール本（ASIN・終了日・店主のひとこと）・新着ジャンルを書く。日付は日本時間で判定し期限切れは自動で外れる（`?sale=YYYY-MM-DD` で確認）。価格は表示しない（PA-API以外の価格表示は不可）。紹介文は店主自身の言葉にする（2026-04の規約改定で独自コメント必須）。Amazonのページを自動で読み取る（スクレイピング）仕組みは作らない。
