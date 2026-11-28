-- DesignRationaleLens: 要件定義書
-- 000〜005 を実行済みの場合はこのファイルを追加で実行してください。
-- Supabase の SQL Editor、または psql で実行してください。

BEGIN;

-- ----------------------------------------------------------------
-- requirements: 要件定義書（プロジェクトごとに複数）
--   description は Markdown 形式の本文
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS requirements (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id  UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    title       TEXT NOT NULL CHECK (btrim(title) <> ''),
    description TEXT NOT NULL DEFAULT '',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE requirements DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS requirements_project_id_idx ON requirements(project_id);

DROP TRIGGER IF EXISTS requirements_updated_at ON requirements;
CREATE TRIGGER requirements_updated_at
    BEFORE UPDATE ON requirements
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

COMMIT;
