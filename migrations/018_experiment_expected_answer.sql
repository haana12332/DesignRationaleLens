-- DesignRationaleLens: 課題の正解（模範解答）
-- 017 を実行済みの場合はこのファイルを追加で実行してください。
-- Supabase の SQL Editor、または psql で実行してください。何度実行しても同じ状態になります。
--
--   question_attempts.expected_answer : 課題の正解（taskSets.ts の answer）。被験者には表示しない。
--                                       被験者の回答（answer）と並べて採点するために、出題時の値を残す。

BEGIN;

ALTER TABLE question_attempts ADD COLUMN IF NOT EXISTS expected_answer TEXT NOT NULL DEFAULT '';

COMMIT;
