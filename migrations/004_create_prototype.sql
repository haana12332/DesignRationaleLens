-- DesignRationaleLens: プロトタイプモード用テーブル
-- 000〜003 を実行済みの場合はこのファイルを追加で実行してください。
-- Supabase の SQL Editor、または psql で実行してください。

-- ----------------------------------------------------------------
-- prototype_page_settings: ページ（gui_artifact）ごとのプレビュー設定
--   viewport_*: プレビュー時の表示枠の大きさ。NULL ならページ全体の大きさ
--   scroll_direction: 表示枠からはみ出した部分をどの方向にスクロールできるか
--   fixed_layer_node_ids: スクロールしても位置が固定されるレイヤー（ヘッダーなど）
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS prototype_page_settings (
    gui_artifact_id      UUID PRIMARY KEY REFERENCES gui_artifacts(id) ON DELETE CASCADE,
    project_id           UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    viewport_width       DOUBLE PRECISION,
    viewport_height      DOUBLE PRECISION,
    scroll_direction     TEXT NOT NULL DEFAULT 'vertical'
        CHECK (scroll_direction IN ('none', 'vertical', 'horizontal', 'both')),
    fixed_layer_node_ids UUID[] NOT NULL DEFAULT '{}',
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS prototype_page_settings_project_id_idx ON prototype_page_settings(project_id);

DROP TRIGGER IF EXISTS prototype_page_settings_updated_at ON prototype_page_settings;
CREATE TRIGGER prototype_page_settings_updated_at
    BEFORE UPDATE ON prototype_page_settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();


-- ----------------------------------------------------------------
-- prototype_interactions: レイヤーをクリックしたときの動作
--   1 レイヤーにつき 1 つ（source_layer_node_id が一意）
--   action:
--     navigate  … destination_artifact_id のページへ移動
--     back      … 直前のページへ戻る
--     scroll_to … 同じページ内の destination_layer_node_id までスクロール
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS prototype_interactions (
    id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id                UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    source_layer_node_id      UUID NOT NULL UNIQUE REFERENCES layer_nodes(id) ON DELETE CASCADE,
    trigger                   TEXT NOT NULL DEFAULT 'click' CHECK (trigger IN ('click')),
    action                    TEXT NOT NULL CHECK (action IN ('navigate', 'back', 'scroll_to')),
    destination_artifact_id   UUID REFERENCES gui_artifacts(id) ON DELETE CASCADE,
    destination_layer_node_id UUID REFERENCES layer_nodes(id) ON DELETE CASCADE,
    transition                TEXT NOT NULL DEFAULT 'instant'
        CHECK (transition IN ('instant', 'dissolve', 'slide_left', 'slide_right')),
    created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS prototype_interactions_project_id_idx ON prototype_interactions(project_id);

DROP TRIGGER IF EXISTS prototype_interactions_updated_at ON prototype_interactions;
CREATE TRIGGER prototype_interactions_updated_at
    BEFORE UPDATE ON prototype_interactions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();


-- 開発中は RLS を無効化
ALTER TABLE prototype_page_settings DISABLE ROW LEVEL SECURITY;
ALTER TABLE prototype_interactions  DISABLE ROW LEVEL SECURITY;
