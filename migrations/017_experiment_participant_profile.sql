-- DesignRationaleLens: 被験者の属性・質問対象のプロジェクト名・質問文
-- 016 を実行済みの場合はこのファイルを追加で実行してください。
-- Supabase の SQL Editor、または psql で実行してください。何度実行しても同じ状態になります。
--
--   experiment_sessions
--     project_name                : 質問がどのプロジェクトに対するものか（課題セットの projectName）
--     affiliation                 : 所属
--     grade                       : 学年
--     has_design_work_experience  : デザイン系の業務経験があるか
--     ui_design_years             : UI 設計の経験年数
--   question_attempts
--     question_text               : 出題した質問文。回答（answer）と同じ行に持ち、質問と回答を 1 対 1 で対応させる
--                                   （1 セッションで 1 つの質問に 1 行。UNIQUE(session_id, question_id) は 016 で設定済み）

BEGIN;

ALTER TABLE experiment_sessions ADD COLUMN IF NOT EXISTS project_name               TEXT;
ALTER TABLE experiment_sessions ADD COLUMN IF NOT EXISTS affiliation                TEXT;
ALTER TABLE experiment_sessions ADD COLUMN IF NOT EXISTS grade                      TEXT;
ALTER TABLE experiment_sessions ADD COLUMN IF NOT EXISTS has_design_work_experience BOOLEAN;
ALTER TABLE experiment_sessions ADD COLUMN IF NOT EXISTS ui_design_years            NUMERIC(4, 1);

ALTER TABLE experiment_sessions DROP CONSTRAINT IF EXISTS experiment_sessions_ui_design_years_check;
ALTER TABLE experiment_sessions ADD CONSTRAINT experiment_sessions_ui_design_years_check
    CHECK (ui_design_years IS NULL OR ui_design_years >= 0);

ALTER TABLE question_attempts ADD COLUMN IF NOT EXISTS question_text TEXT NOT NULL DEFAULT '';

COMMIT;
