-- DesignRationaleLens: 要件定義書に挿入する画像
-- 018 を実行済みの場合はこのファイルを追加で実行してください。
-- Supabase の SQL Editor、または psql で実行してください。何度実行しても同じ状態になります。
--
--   projects ── requirement_images
--     要件定義書（Markdown）からは ![名前](/api/requirement-images/<id>) で参照する。
--     まだ保存していない要件定義書にも貼れるよう、プロジェクトに紐づける（プロジェクトを消すと一緒に消える）。
--     data は画像本体の Base64（data URL の「,」より後ろ）。

BEGIN;

CREATE TABLE IF NOT EXISTS requirement_images (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id  UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    file_name   TEXT NOT NULL DEFAULT '',
    mime_type   TEXT NOT NULL,
    data        TEXT NOT NULL,
    byte_size   INTEGER NOT NULL,
    width       INTEGER,
    height      INTEGER,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- SVG はスクリプトを含められるので受け付けない
    CONSTRAINT requirement_images_mime_check CHECK (mime_type IN ('image/png', 'image/jpeg', 'image/webp', 'image/gif')),
    CONSTRAINT requirement_images_size_check CHECK (byte_size > 0)
);

ALTER TABLE requirement_images DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS requirement_images_project_id_idx ON requirement_images(project_id);

COMMIT;
