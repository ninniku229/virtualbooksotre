# こもれび書店 — Claude Code 向けメモ

- ビルド不要の静的サイト（three.js r128 を CDN から読み込み）。Vercel で `main` を自動公開。
- データは `data/books.js`（`window.SHOP_BOOKS`）と `data/ranking.js`（`window.SHOP_RANKING`）。設定は `js/config.js`（`window.SHOP_CONFIG`）。fetch を使わないので `file://` でも動く。
- アソシエイトIDは `js/config.js` の `associateTag` の1か所だけ。他の場所にIDを書かない。
- `ranking.js` のタイトルは `books.js` の `title` と完全一致が必要（一致しないものは表示から外れる）。
- ランキングは「店主おすすめ」表記。売上順位に見える文言にしない。全Amazonリンクに `rel="sponsored"` と開示文を保つ。
- オーナーは日本語話者で非エンジニア寄り。変更内容は日本語で短く説明する。
