# こもれび書店 — Claude Code 向けメモ

- ビルド不要の静的サイト（three.js r128 を CDN から読み込み）＋ Vercel Function 1つ（`api/cover.js`、楽天の表紙画像を同一オリジンで中継しWebGLテクスチャに使う）。Vercel で `main` を自動公開。
- 棚データは `data/books.js`（`window.SHOP_SOURCE`, `window.SHOP_BOOKS`）と `data/ranking.js`（`window.SHOP_RANKING`、本オブジェクトの配列。旧形式のタイトル文字列も可）。GitHub Actions（`.github/workflows/update-books.yml`、毎朝6時JST）が `scripts/update-books.mjs` で楽天ブックス書籍検索API（sort=sales）から生成してコミットする。手で編集しない。棚の種類は `scripts/shelves.mjs`。
- 楽天ウェブサービス規約: 楽天データで並べた本の収益化は楽天アフィリエイトのみ（Amazonリンクを付けない）。クレジット「Supported by Rakuten Developers」を表示し続ける。APIキーはGitHub Secretsにだけ置き、リポジトリに書かない。
- アソシエイトIDは `js/config.js` の `associateTag` の1か所だけ。
- 全アフィリエイトリンクに `rel="sponsored"` と開示文を保つ。ランキングは楽天データのときだけ「売れ筋」と表示し、手入力のときは「店主おすすめ」と表示する。
- オーナーは日本語話者で非エンジニア寄り。変更内容は日本語で短く説明する。
