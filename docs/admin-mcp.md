# admin MCP

管理画面の操作を、AI のクライアント（Claude Code、claude.ai、Claude Tag など）から行うための MCP サーバー。admin アプリの `/api/mcp` で動く。使えるのは管理者だけで、操作は許可した管理者本人として記録される。

この資料は現在の仕様と設定をまとめる。経緯と設計の判断は次を参照。

- ツール: [docs/20261204_1124_admin_MCPで管理画面の操作を行う_Issue294実装計画.md](./20261204_1124_admin_MCPで管理画面の操作を行う_Issue294実装計画.md)
- 認証: [docs/20261207_0726_admin_MCPの管理者ごとのOAuth認証.md](./20261207_0726_admin_MCPの管理者ごとのOAuth認証.md)

## URL

| 環境 | URL |
| --- | --- |
| ローカル | `http://localhost:3001/api/mcp` |
| develop | `https://saga-kocho-admin-git-develop-c4j.vercel.app/api/mcp` |
| 本番 | `<admin の URL>/api/mcp` |

## つなぎ方

初回だけブラウザで admin の同意画面が開く。管理者でログインし、アプリ名と戻り先を確かめて「許可」する。以後はクライアントがトークンを自動で更新する。

### Claude Code

```bash
claude mcp add --transport http saga-admin <URL>
```

Claude Code の `/mcp` から認証する。Codex CLI や Cursor など、ほかの手元のクライアントも同じ流れで使える（MCP の OAuth に対応していれば）。

### claude.ai（Web、デスクトップ、モバイル）

設定のコネクタから、カスタムコネクタとして `<URL>` を追加し、「接続」する。Team / Enterprise プランでは、Owner が組織のコネクタ一覧に追加し、各メンバーが自分のアカウントで接続する。

admin に `ADMIN_MCP_OAUTH_ALLOWED_REDIRECT_ORIGINS=https://claude.ai` が必要（[設定](#設定)）。

### Claude Tag（Slack）

各管理者が claude.ai に追加した個人のコネクタ（Personal connectors）として使う。Slack で依頼すると、スレッドに本人だけに見える確認が出る。

**Claude Tag の Connections（共有のコネクタ）には追加しない。** 共有のコネクタはサインインした 1 人の管理者として動き、そのチャンネルの誰でも操作できてしまう。Claude Tag 側にこれを禁止する設定はないので、運用で守る。

## 認証のしくみ

- 認可サーバーは Supabase Auth の OAuth 2.1 サーバー（beta）。MCP クライアントは動的クライアント登録で自分を登録する。
- `/api/mcp` は未認証のリクエストに 401 を返し、`/.well-known/oauth-protected-resource/api/mcp` で認可サーバー（`<SUPABASE_URL>/auth/v1`）を知らせる。
- Supabase は同意画面を `Site URL + /oauth/consent` に開く。Site URL が web のとき（ローカル）は、web の `/oauth/consent` が admin の `/oauth/consent` に転送する。
- `/api/mcp` はリクエストごとに、トークンの署名、OAuth で発行されたトークンであること（`client_id` クレーム）、ユーザーが今も管理者でアカウントが停止されていないことを確かめる。
- OAuth のトークンは、管理画面のセッションとしては受け付けない。

## 設定

### 環境変数

どちらも秘密の値ではない。Secret（Vercel の Sensitive）にはせず、値が見える普通の変数として登録する。

| 名前 | 置き場所 | 読むもの | 必須 | 内容 |
| --- | --- | --- | --- | --- |
| `ADMIN_MCP_OAUTH_ALLOWED_REDIRECT_ORIGINS` | Vercel の admin プロジェクトの Environment Variables（develop は Preview のブランチ `develop`、本番は Production） | admin（同意画面） | claude.ai / Claude Tag を使うとき | 同意画面で「許可」してよい戻り先のオリジン。変えたら admin を再デプロイする |
| `SUPABASE_AUTH_SITE_URL` | GitHub の environment（staging / Production）の Variable | デプロイの `supabase config push` | はい（未設定だとデプロイが止まる） | Supabase の Site URL。その環境の admin の URL（[Supabase](#supabase) を参照） |

`ADMIN_MCP_OAUTH_ALLOWED_REDIRECT_ORIGINS` の決まり:

- ループバック（`http://localhost`、`http://127.0.0.1`、`http://[::1]`、ポートは任意）は設定しなくても許可する。Claude Code など手元のクライアントだけなら空でよい。
- 複数はカンマ区切り（例: `https://claude.ai,https://example.com`）。`https://` のオリジンだけが有効で、パスは無視される。ホストとポートは完全一致で照合する。URL として読めない値は無視される。
- 許可リストのオリジンなら、誰が登録したアプリでも許可できる。自分たちが信頼するサービスのオリジンだけを書く。
- 許可されない戻り先のとき、同意画面は拒否だけを出す。

ほかの環境変数は [Vercel デプロイ手順](./20260730_1844_vercel_deploy_guide.md) と [develop 環境の環境変数チェックリスト](./20260906_2230_develop環境_全サービス環境変数チェックリスト.md) を参照。

### Supabase

- OAuth Server を有効にし、Authorization Path を `/oauth/consent`、動的クライアント登録を有効にする。`supabase/config.toml` の `[auth.oauth_server]` にあり、デプロイの `supabase config push` で反映される。
- Site URL は、`/oauth/consent` を持つアプリ（admin、または admin に転送する web）を指す。web を指すときは、web の `ADMIN_URL` が admin を指していること。
- `supabase/config.toml` の `site_url` はローカル用。staging と本番では、デプロイの `supabase config push` が GitHub の environment（staging / Production）の Variable `SUPABASE_AUTH_SITE_URL`（その環境の admin の URL）で上書きする。Supabase の画面で直接変えても、次のデプロイでこの値に戻る。admin の URL が変わったら Variable を変えて再デプロイする。
- JWT の署名鍵は非対称鍵（ES256 / RS256）を勧める。対称鍵（HS256）でも動くが、トークンを確かめるたびに Supabase に問い合わせる。

## ツール

全 54 個。書き込みツールは、許可した管理者を操作者として `reviewed_by` / `edited_by`、プロンプトの版、監査ログに記録する。

印の意味:

- **書**: データを変える
- **確認**: `confirm: true` が必要
- **LLM**: LLM を呼ぶ（時間と費用がかかる）
- **Batch**: AWS Batch にジョブを投入する

### 施策

| ツール | 内容 | 印 |
| --- | --- | --- |
| `list_bills` | 施策一覧を取得 | |
| `get_bill` | 施策詳細を取得 | |
| `get_bill_by_slug` | slug で施策を検索 | |
| `create_bill` | 施策を作成 | 書 |
| `update_bill` | 施策を更新 | 書 |
| `update_bill_publish_status` | 公開ステータスを変更 | 書 |
| `update_bill_contents` | コンテンツを更新 | 書 |
| `update_bill_tags` | タグを更新 | 書 |
| `duplicate_bill` | 施策を複製 | 書 |
| `delete_bill` | 施策を削除 | 書・確認 |
| `generate_preview_url` | 下書きの施策・インタビューのプレビュー URL を発行 | 書 |

### タグ

| ツール | 内容 | 印 |
| --- | --- | --- |
| `list_tags` | タグ一覧を取得 | |
| `create_tag` | タグを作成 | 書 |
| `update_tag` | タグを更新 | 書 |
| `delete_tag` | タグを削除 | 書・確認 |

### 意見募集

| ツール | 内容 | 印 |
| --- | --- | --- |
| `list_interview_configs` | 意見募集の一覧を取得 | |
| `get_interview_config` | 意見募集の詳細を取得 | |
| `create_interview_config` | 意見募集を作成 | 書 |
| `update_interview_config` | 意見募集を部分更新 | 書 |
| `revert_interview_config_to_draft` | 下書きに戻す | 書 |
| `duplicate_interview_config` | 意見募集を複製 | 書 |
| `delete_interview_config` | 意見募集を削除（終了にする） | 書・確認 |
| `save_interview_questions` | 質問を保存（公開中の意見募集を質問 0 件にはできない） | 書 |
| `get_interview_metrics_by_config` | AI インタビューの実施状況を取得 | |

### 回答とレポート

| ツール | 内容 | 印 |
| --- | --- | --- |
| `list_respondents` | 回答一覧を取得 | |
| `get_respondent_detail` | 回答の詳細（会話ログ）を取得 | |
| `list_reports_for_review` | 公開判断用の回答一覧を取得（ページ送り） | |
| `update_report_visibility` | 回答の公開・非公開を切り替え | 書 |
| `count_bulk_publish_targets` | 一括公開の対象件数を取得 | |
| `bulk_publish_reports` | 回答を一括公開（`expectedCount` が今の件数と違えば拒否） | 書 |
| `list_moderation_target_ids` | モデレーション採点の対象 ID を取得 | |
| `run_moderation_scoring` | モデレーション採点（設定によっては自動公開も行う） | 書・LLM |
| `run_content_richness_scoring` | 情報充実度の採点 | 書・LLM |

### トピック分析

| ツール | 内容 | 印 |
| --- | --- | --- |
| `get_topic_analysis` | 最新のトピック分析を取得 | |
| `list_user_topic_analysis_versions` | ユーザー視点トピック分析の版の一覧 | |
| `get_user_topic_analysis` | 分析結果を取得 | |
| `get_user_topic_analysis_status` | 分析の状態を取得 | |
| `dispatch_user_topic_analysis` | 意見募集の分析を開始 | 書・Batch |
| `dispatch_all_user_topic_analysis` | 全意見募集の分析を開始 | 書・Batch |
| `set_user_topic_analysis_version_published` | 版の公開状態を変更（公開は `completed` の版だけ） | 書 |
| `delete_user_topic` | トピックを削除（子のないトピックだけ） | 書・確認 |

### 声のまとめ

| ツール | 内容 | 印 |
| --- | --- | --- |
| `get_voice_summary` | 声のまとめを取得 | |
| `generate_voice_summary` | 下書きを生成 | 書・LLM |
| `save_voice_summary_draft` | 下書きを保存 | 書 |
| `publish_voice_summary` | 公開 | 書 |
| `unpublish_voice_summary` | 非公開にする | 書 |
| `duplicate_voice_summary` | 複製 | 書 |

### AI プロンプトと公開チャット

| ツール | 内容 | 印 |
| --- | --- | --- |
| `list_ai_prompts` | AI プロンプト一覧を取得 | |
| `get_ai_prompt` | AI プロンプトを取得 | |
| `save_ai_prompt` | 下書きの版を保存 | 書 |
| `publish_ai_prompt` | 版を公開 | 書 |
| `preview_ai_prompt` | 本番と同じ材料で埋めた本文を見る（LLM は呼ばず、保存しない） | |
| `get_public_chat_settings` | 公開チャット設定を取得 | |
| `update_public_chat_settings` | 公開チャット設定を更新 | 書 |

ツールの定義（引数、説明）は `admin/src/features/mcp/server/tools/register-*-tools.ts` にある。住民や AI が書いた文章を返すツールは、結果を信用しない入力として印をつけて返す（`untrustedJsonResult`）。

## 運用

- **管理者権限を外す、アカウントを停止する**: 次のリクエストから拒否される。
- **許可を取り消す**: Supabase の Auth で、そのクライアントへの許可（grant）を消す。リフレッシュトークンは使えなくなるが、発行済みのアクセストークンは期限（1 時間）まで有効。
- **権限の範囲**: スコープで権限を分けられない（Supabase がカスタムスコープに未対応）。許可したクライアントは、上のツールをすべて使える。
- **共有トークン**: `ADMIN_MCP_TOKEN` と `ADMIN_MCP_ACTOR_ID` は廃止した。自動で動くエージェントも OAuth で接続する。

## 困ったとき

- **同意画面に「許可」が出ない**: 戻り先が許可されていない。画面に出ている戻り先のオリジンを `ADMIN_MCP_OAUTH_ALLOWED_REDIRECT_ORIGINS` に足して再デプロイする（信頼できるサービスの場合だけ）。
- **ブラウザが localhost や別のサイトに飛ぶ**: Supabase の Site URL が `/oauth/consent` を持つアプリを指していない。GitHub の environment の Variable `SUPABASE_AUTH_SITE_URL` を確かめて、再デプロイする。
- **同意画面に「認可リクエストが見つからないか、期限が切れています」と出る**: 認可リクエストの期限切れか、Supabase の OAuth Server が無効。クライアントからもう一度接続する。
- **ツールを呼ぶと 401**: トークンの期限切れで更新に失敗した、管理者権限が外れた、またはアカウントが停止された。クライアントから再認証する。
