-- DesignRationaleLens: 設計根拠に「操作内容」を持たせる（時系列ビュー用）
-- 000〜013 を実行済みの場合はこのファイルを追加で実行してください。
-- Supabase の SQL Editor、または psql で実行してください。何度実行しても同じ状態になります。
--
--   rationale_comments
--     operation_content … その設計作業で何をしたか（時系列ビューだけで使う）。
--                         既存データは NULL のまま（壊れない）。

BEGIN;

ALTER TABLE rationale_comments
  ADD COLUMN IF NOT EXISTS operation_content TEXT;

COMMIT;
