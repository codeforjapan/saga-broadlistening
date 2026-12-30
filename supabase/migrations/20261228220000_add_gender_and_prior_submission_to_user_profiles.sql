-- ============================================================
-- 回答者の属性に、性別と、市に意見を届けた経験を足す
-- #339
--
-- どちらも任意。未回答は null のまま持つ。
-- 年代の選択肢も変わる（60代以上を4つに分け、10代を10代以下にする）が、列はそのまま使う。
-- 前の選択肢で保存した値（60s_over など）は新しい選択肢に分けられないので、ここでは変えない。
-- ============================================================

alter table user_profiles
  add column gender text,
  add column has_prior_submission boolean;

comment on column user_profiles.age_group is '年代のコード（10s / 20s / 30s / 40s / 50s / 60s / 70s / 80s / 90s_over）。10s は10代以下。60s_over（60代以上）は前の選択肢で保存した値。未回答は null';
comment on column user_profiles.gender is '性別のコード（male / female / other / no_answer）。no_answer は「回答しない」を選んだ場合。未回答は null';
comment on column user_profiles.area is '住んでいるエリアのコード。区分はアプリ側の定数で管理する。no_answer は「回答しない」を選んだ場合。未回答は null';
comment on column user_profiles.has_prior_submission is 'このサービス以外で市に意見を届けたことがあるか。未回答は null';
