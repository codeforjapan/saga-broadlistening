# Fork ガイドライン

本リポジトリは [AGPL-3.0 ライセンス](./LICENSE) の下で公開されており、誰でも自由に fork・改変・再配布できます。ただし、**商標保護と利用者の混乱防止** のため、fork して独自にサービスを運営する場合は以下のガイドラインに従ってください。

これらの要件は AGPL-3.0 第7条 (c)(d)(e) に基づく追加条件です。

## 必須要件

### 1. サービス名称

- 「みらい議会」の名称を使用する場合は **「みらい議会＠地域名」** の形式にしてください
  - 例: 「みらい議会＠渋谷区」「みらい議会＠福岡市」
- 独自のサービス名を使用する場合は、この形式に限りません
- `packages/branding/src/brand.config.ts` の `siteName`・`siteDescription`・`keywords` 等を変更してください

### 2. ロゴの変更

- **チームみらいのロゴは使用しないでください**
- 独自のロゴを `web/public/` に置き、`packages/branding/src/brand.config.ts` の `assets.logo`・`assets.logoCompact`（SVGと実寸）・`assets.ogpLogoSrc`（PNG）にそのパスを指定してください
- チャットのAIアバターは `assets.chatAvatarSrc` で指定します。`null` にすると汎用のデフォルトアイコン（`/icons/ai-chat.svg`）を表示します
- 指定できるのは `web/public/` 配下のローカルパス（`/` 始まり）のみです。`packages/branding` のテストが、指定したファイルが実在するかを確認します
- favicon やPWAアイコン（`web/public/icons/`）も独自のものに変更してください。PWAアイコンの生成元は `scripts/pwa-icons/` です
- PWA の名前・説明文・色（manifest）は `brand.config.ts` とパレットから自動で作られます

### 3. OGP 画像の変更

- サイト共通の OGP 画像を `web/public/` に置き、`brand.config.ts` の `assets.ogpImage` に指定してください（既定は `web/public/ogp.jpg`）

### 4. カラーテーマの変更

- **primary カラーをそのまま使用しないでください**
- カラーは `packages/branding/src/palette.ts` に集約されています。パレットを変更後、`pnpm --filter @mirai-gikai/branding build:css` で `tokens.css` を再生成してください
- 画面の色・見出しの書体・ページの地は、テーマとして `packages/branding/src/brand.themes.ts` に書きます。テーマはサービスの役割で分かれています
  - `default`：施策紹介などサイト全体の土台。すべての値を書きます。クラスのないページ（admin を含む）もこの値になります
  - `interview`：AIインタビューの画面（`.theme-interview` の配下）。`default` と変えたい値だけを書きます。書かなかった値は `default` の値になります
  - 変更後は、パレットと同じく `build:css` で `tokens.css` を再生成してください。`packages/branding` のテストが、文字と面の色の組み合わせのコントラスト（WCAG AA）を確認します
- ブラウザUI・PWAのテーマ色は `packages/branding/src/brand-meta.ts` の `THEME_COLOR` 等を変更してください

### 5. 免責文言の表示

- サービス内のわかりやすい場所に以下の文言を表示してください:

  > これは政党チームみらいが運営しているものではありません

- フッターやアバウトページなどに配置することを推奨します

## 推奨事項

### 本家へのリンク

- サービス内に本家「みらい議会」へのリンクを掲載することを推奨します
  - リンク先: https://gikai.team-mir.ai/
- フッターや免責文言と合わせて表示するのがおすすめです

## 変更が必要なファイル一覧（参考）

> **注意**: 以下は本ガイドライン作成時点でのファイルパスです。開発の進行に伴い、パスやファイル名が変更される場合があります。

| 対象 | ファイルパス | 変更内容 |
|------|------------|----------|
| サービス名・説明文 | `packages/branding/src/brand.config.ts` | `siteName`, `hashtag`, `copyright`, `voiceSummaryName`, `siteDescription`, `keywords` |
| ロゴ・AIアバター・OGP画像 | `packages/branding/src/brand.config.ts` | `assets`（画像は `web/public/` に置いてパスを指定） |
| 外部リンク | `packages/branding/src/brand.config.ts` | `links`（不具合報告フォーム、ソースコードの公開先、fork ガイドライン） |
| 回答者に選んでもらうエリア | `packages/branding/src/brand.config.ts` | `respondentAreaOptions`（`value` は DB に保存するコード。「回答しない」は自動で最後に付く） |
| テーマカラー | `packages/branding/src/palette.ts` | パレット変更後 `build:css` で再生成 |
| テーマ（色の役割・見出しの書体・ページの地） | `packages/branding/src/brand.themes.ts` | `default` と `interview`（差分のみ）。変更後 `build:css` で再生成 |
| テーマカラー | `packages/branding/src/brand-meta.ts` | `THEME_COLOR` 等 |
| favicon / PWA | `web/public/icons/` | 独自アイコンに差し替え |
| favicon / PWA の生成元 | `scripts/pwa-icons/` | ロゴに合わせて SVG を更新し PNG を再生成 |
| 文言中の自治体名 | `web/src`・`admin/src` の各画面 | 「佐賀市」が画面の文言や規約に直接書かれている。`grep -rn 佐賀市 web/src admin/src` で探して書き換える |
| 免責文言 | フッター等 | 免責文言を追加 |
| 施策の親子関係（任意） | admin の施策編集「親施策」 | 使わなくてよい。親施策が1件もなければ、TOP はテーマにつながる施策ごとに1枚のカードを出す |

## AGPL-3.0 ライセンスとの関係

本ガイドラインは AGPL-3.0 の第7条に基づく追加条件として位置づけられます。

- **第7条 (c)**: 改変版が元のバージョンとは異なることを合理的な方法で示すことを要求できます。サービス名称の変更やロゴの差し替えはこの条項に該当します。
- **第7条 (d)**: ライセンサーや作者の名前を宣伝目的で使用することを制限できます。チームみらいの名前やロゴを無断で利用したマーケティングはこの条項により制限されます。
- **第7条 (e)**: 商標権に基づく権利の付与を拒否できます。「チームみらい」の商標を fork 版で使用する権利は付与されません。

AGPL-3.0 が保証するソースコードの自由な利用・改変・再配布の権利は一切制限されません。本ガイドラインはあくまで本家サービスとの混同を防ぐためのものです。

## AGPL-3.0 の主な義務（参考）

fork して独自サービスを運営する場合、AGPL-3.0 により以下の義務を負います:

- **ソースコードの公開**: ネットワーク経由でサービスを利用するユーザーに対して、改変後のソースコードへのアクセス手段を提供する必要があります（第13条）
- **ライセンスの継承**: 改変版も AGPL-3.0 で配布する必要があります
- **変更の明示**: 改変を行った旨と日付を明記する必要があります（第5条 (a)）
