-- DesignRationaleLens: 設計根拠に「設計時の判断型」と記録内容を持たせる
-- 000〜008 を実行済みの場合はこのファイルを追加で実行してください。
-- Supabase の SQL Editor、または psql で実行してください。何度実行しても同じ状態になります。
--
--   rationale_comments
--     determine_type … 設計時の判断型の code（object_purpose など）。以前のコメントは NULL のまま
--     payload        … 判断型ごとの記録項目（JSON）。例:
--                        想定デバイス      { "comment": "...", "heatmap": { "dataUrl": "data:image/jpeg;base64,..." }, "definition": "..." }
--                        下位オブジェクト  { "todo": ["..."], "notTodo": ["..."] }
--     content        … メインのコメント（payload の先頭の文章と同じ。一覧・検索用）
--
--   判断型ごとの項目は frontend/src/domain/designDecision/types/ の record が元。

BEGIN;

ALTER TABLE rationale_comments
    ADD COLUMN IF NOT EXISTS determine_type TEXT,
    ADD COLUMN IF NOT EXISTS payload        JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE rationale_comments
    DROP CONSTRAINT IF EXISTS rationale_comments_determine_type_check,
    DROP CONSTRAINT IF EXISTS rationale_comments_payload_check;

ALTER TABLE rationale_comments
    ADD CONSTRAINT rationale_comments_determine_type_check CHECK (
        determine_type IS NULL OR determine_type IN (
            'static_property', 'child_composition', 'object_purpose', 'dynamic_property',
            'state_transition', 'arrangement', 'class_or_token_purpose', 'class_or_token_reuse',
            'interaction', 'state', 'data_input', 'target_device'
        )
    ),
    ADD CONSTRAINT rationale_comments_payload_check CHECK (jsonb_typeof(payload) = 'object');

CREATE INDEX IF NOT EXISTS rationale_comments_determine_type_idx ON rationale_comments(determine_type);

ALTER TABLE rationale_comments DISABLE ROW LEVEL SECURITY;

COMMIT;
