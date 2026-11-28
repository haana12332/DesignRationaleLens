-- DesignRationaleLens: gui_artifacts に project_id を追加
-- 001, 002 を実行済みの場合はこのファイルを追加で実行してください。
-- Supabase の SQL Editor、または psql で実行してください。

ALTER TABLE gui_artifacts
    ADD COLUMN IF NOT EXISTS project_id UUID REFERENCES projects(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS gui_artifacts_project_id_idx ON gui_artifacts(project_id);
