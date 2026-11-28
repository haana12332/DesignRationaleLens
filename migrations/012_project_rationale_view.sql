-- ================================================================
-- DesignRationaleLens: プロジェクトごとの設計根拠の表示方法
-- 000〜011 を実行済みの場合はこのファイルを追加で実行してください。
-- Supabase の SQL Editor、または psql で実行してください。何度実行しても同じ状態になります。
--
--   projects.rationale_view … 設計根拠をどう見せるか（プロジェクト作成時に決め、あとから変えない）
--     structure … 構造ベース（Atomic Design の層・コンポーネント・属性・リンクに沿って見せる。今の表示）
--     timeline  … 時系列ベース（設計の判断を記録した順に見せる。今後作る）
--   比較検証のため、既存のプロジェクトは今の表示（structure）にする。
-- ================================================================

BEGIN;

ALTER TABLE projects ADD COLUMN IF NOT EXISTS rationale_view TEXT NOT NULL DEFAULT 'structure';

ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_rationale_view_check;
ALTER TABLE projects ADD CONSTRAINT projects_rationale_view_check
    CHECK (rationale_view IN ('structure', 'timeline'));

COMMIT;
