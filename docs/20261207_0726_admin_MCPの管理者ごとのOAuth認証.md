# admin MCP の管理者ごとの OAuth 認証

Issue #294（PR #295）の追加作業。admin MCP の認証を、共有トークン（`ADMIN_MCP_TOKEN`）から、管理者ごとの OAuth 2.1 に置き換える。

## 目的

- MCP からの操作を、操作した管理者本人として記録する。`ADMIN_MCP_ACTOR_ID` の固定値はやめる。
- 秘密の値を配らずに使えるようにする。MCP クライアント（Claude Code など）は初回にブラウザを開き、管理画面と同じログインで許可する。
- 管理者権限を外した人は、MCP も使えなくする。

## 方式

Supabase Auth の OAuth 2.1 サーバー機能（beta）を認可サーバーにし、admin の `/api/mcp` を保護リソースにする。

1. MCP クライアントが `/api/mcp` を呼ぶと 401 と `WWW-Authenticate: Bearer resource_metadata=".../.well-known/oauth-protected-resource"` が返る。
2. クライアントは admin の `/.well-known/oauth-protected-resource` から認可サーバー（`<SUPABASE_URL>/auth/v1`）を知り、Supabase Auth のメタデータを読む。
3. クライアントは動的クライアント登録（`/auth/v1/oauth/clients/register`）で自分を登録し、PKCE つきで `/auth/v1/oauth/authorize` を開く。
4. Supabase Auth は `site_url + /oauth/consent?authorization_id=...` に転送する。`site_url` は web なので、web の `/oauth/consent` が admin の `/oauth/consent` に転送する。
5. admin の同意画面は、ログインしていなければログイン画面に送り、ログイン後に戻す（`next`）。管理者がアプリ名・戻り先・許可される内容を見て「許可」すると、admin が Supabase Auth の同意 API を呼び、クライアントの戻り先に認可コードつきで戻る。
6. クライアントは `/auth/v1/oauth/token` でアクセストークン（JWT、1 時間）とリフレッシュトークンを得て、`/api/mcp` に Bearer で送る。

### トークンの検証（`verifyMcpToken`）

- `auth.getClaims(token)` で署名（JWKS、ES256/RS256）・`iss`・`exp` を検証する。
- `client_id` クレームがない（OAuth で発行されていない、管理画面のセッションなど）トークンは拒否する。
- `sub` のユーザーを secret key で取得し、いまも `app_metadata.roles` に `admin` があるか確かめる。トークン内の `app_metadata` は発行時点の値なので使わない。
- 通れば `AuthInfo.extra.actorId = sub`。ツールは `getActorId(extra)` でこれを使い、`reviewed_by` / `edited_by` / プロンプトの作成者・監査ログに記録する。

### 管理画面のセッションとの分離

Supabase Auth の `GET /user` は OAuth のアクセストークンも受け付ける。MCP 用のトークンを Cookie に入れると管理画面の認証（middleware と `requireAdmin`）を通ってしまうので、どちらでもクレームに `client_id` があるセッションは拒否する。MCP にない管理画面だけの操作（管理者の招待など）に、MCP 用のトークンで届かないようにするため。

### 戻り先の制限

動的登録は誰でもできるので、偽のアプリを登録して管理者に許可させる攻撃を防ぐため、同意画面は戻り先（`redirect_uri`）を制限する。

- 既定で許すのはループバック（`http://localhost`、`http://127.0.0.1`、`http://[::1]`、ポートは任意）だけ。Claude Code などローカルの MCP クライアントはこれで足りる。
- ほかの戻り先（例: claude.ai のコネクタ）は `ADMIN_MCP_OAUTH_ALLOWED_REDIRECT_ORIGINS` にオリジンをカンマ区切りで足す。
- 許されない戻り先のときは「許可」を出さず、拒否だけできる。拒否しても、その戻り先へは送らず admin の画面で終える。
- 同じクライアントを一度許可していると、Supabase Auth は認可リクエストの取得の時点で自動で許可し、認可コードつきの戻り先を返す。許可済みのクライアントが許可リスト外の戻り先も登録していることがあるので、このときも戻り先を確かめ、外なら送らない。

## 決定事項

- 方式は OAuth（Supabase Auth）。個人トークンは作らない。
- PR #295 に含める。`ADMIN_MCP_TOKEN` と `ADMIN_MCP_ACTOR_ID` は廃止する。共有トークンで自動接続していたエージェント（本家 mirai-gikai #766 の mirai-gikai-content など）は、残さない。必要になったら、そのエージェントが OAuth で得たリフレッシュトークンを使い続ける形にする。
- 操作者 ID は必須に戻す。`getActorId` は操作者がなければエラーにする。#295 で `null` を受けるよう広げたサービスの引数（`reviewedBy` / `editedBy` / `actorId`）は `string` に戻す。
- Supabase Auth の同意 API は、`@supabase/supabase-js` 2.74 に `auth.oauth.*` がないので REST（`GET /auth/v1/oauth/authorizations/{id}`、`POST .../consent`）を直接呼ぶ。依存の更新はしない。

## 変更するもの

- `supabase/config.toml`: `[auth.oauth_server]` を有効化（`authorization_url_path = "/oauth/consent"`、動的登録を有効）。
- web: `/oauth/consent` を admin に転送する Route Handler。
- admin:
  - `/.well-known/oauth-protected-resource`（`mcp-handler` の `protectedResourceHandler`）。
  - `/oauth/consent` の同意画面と、許可・拒否の Server Action。
  - `verifyMcpToken` の置き換え、`withMcpAuth` に `resourceMetadataPath` を渡す。
  - middleware: `/.well-known/*` を素通し、未ログインでログインに送るとき `next` をつける。
  - ログイン: `next`（同じオリジンの相対パスだけ）に戻す。パスワード・Google・ログイン済みでログイン画面に来た場合のすべて。
- 環境変数のドキュメント: `ADMIN_MCP_TOKEN` / `ADMIN_MCP_ACTOR_ID` を削除し、`ADMIN_MCP_OAUTH_ALLOWED_REDIRECT_ORIGINS` を追加。本番の Supabase 設定手順を追記。

## 本番で必要な設定

- Supabase ダッシュボード（または `supabase config push`）で OAuth Server を有効化、Authorization Path を `/oauth/consent`、動的クライアント登録を有効にする。
- JWT の署名鍵を非対称鍵（ES256 か RS256）にする。`getClaims` がローカルで検証でき、`openid` スコープの ID トークンも発行できる。
- Site URL は web のまま。web の `ADMIN_URL` が admin を指していること。

## 検証

- 単体テスト: `next` の検証、戻り先の制限、トークンのクレームの判定。
- 統合テスト（`tests/mcp`、ローカル Supabase）: 動的登録 → authorize → 管理者でログイン → 同意サービスで承認 → トークン取得 → `verifyMcpToken` が管理者 ID を返す。管理者でないユーザー、OAuth でないセッショントークン、壊れたトークンは拒否する。
- ローカルで `pnpm dev` を起動し、Claude Code の `claude mcp add --transport http mirai-admin http://localhost:3001/api/mcp` から、ブラウザでの許可を経てツールを呼べること。

## 制限

- Supabase の OAuth 2.1 サーバーは beta。
- スコープで権限は分けられない（Supabase がカスタムスコープに未対応）。許可したクライアントは管理者の MCP 操作をすべて行える。
- トークンを MCP 専用に縛れない。Supabase Auth のアクセストークンは aud が全トークン共通（`authenticated`）で、カスタムスコープもない。同意画面はこの admin にしかないので、OAuth のトークンは admin MCP の同意を経たものだけになる。ただし、管理者でないユーザーが Supabase の同意 API を直接呼んで取ったトークンは、そのユーザーが後で管理者になると MCP で使える。昇格した管理者は管理画面で同じ操作ができるので、許容する。
- 管理者権限を外す、またはアカウントを停止すると、次のリクエストから拒否される。許可の取り消し（grant の削除）はリフレッシュトークンを無効にするが、発行済みのアクセストークンは期限（1 時間）まで有効。ただし管理者権限の確認は毎回行う。
