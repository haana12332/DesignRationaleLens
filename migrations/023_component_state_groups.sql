-- ================================================================
-- DesignRationaleLens: 状態グループ（同じコンポーネントの別の状態をまとめる）
-- 000〜022 を実行済みの場合はこのファイルを追加で実行してください。
-- Supabase の SQL Editor、または psql で実行してください。何度実行しても同じ状態になります。
--
--   状態（バリアント）を持つコンポーネントは、別の状態を別ページのコンポーネントとして置き、
--   状態遷移リンクで結んでいる（例: P_home の O_header と P_home_menu の O_header）。
--   設計根拠はノードごとに付くので、そのままでは状態ごとに根拠が分かれて表示される。
--   状態グループで「同じコンポーネントの状態」としてまとめ、構造型ビューで 1 つのコンテナに並べる。
--
--   component_state_groups … 1 つのコンポーネント（例: O_header）
--   component_states       … その状態 1 つ = レイヤーノード 1 つ（例: 通常 / メニュー開）
--     - 1 つのノードは 1 つのグループにだけ入れる（layer_node_id は UNIQUE）
--     - 基本状態（is_base）はグループに 1 つ。状態によらない設計根拠は基本状態のノードに記録する
--     - 設計根拠そのものは今までどおり rationale_comments.layer_node_id に付く（この表は束ねるだけ）
-- ================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS component_state_groups (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id  UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name        TEXT NOT NULL DEFAULT '',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS component_state_groups_project_id_idx ON component_state_groups(project_id);

CREATE TABLE IF NOT EXISTS component_states (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id       UUID NOT NULL REFERENCES component_state_groups(id) ON DELETE CASCADE,
    layer_node_id  UUID NOT NULL REFERENCES layer_nodes(id) ON DELETE CASCADE,
    state_name     TEXT NOT NULL,
    is_base        BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order     INT NOT NULL DEFAULT 0,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT component_states_layer_node_id_key UNIQUE (layer_node_id),
    CONSTRAINT component_states_state_name_check CHECK (btrim(state_name) <> '')
);

CREATE INDEX IF NOT EXISTS component_states_group_id_idx ON component_states(group_id);
-- 基本状態はグループに 1 つだけ
CREATE UNIQUE INDEX IF NOT EXISTS component_states_one_base_idx ON component_states(group_id) WHERE is_base;

ALTER TABLE component_state_groups DISABLE ROW LEVEL SECURITY;
ALTER TABLE component_states DISABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS component_state_groups_updated_at ON component_state_groups;
CREATE TRIGGER component_state_groups_updated_at
    BEFORE UPDATE ON component_state_groups
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS component_states_updated_at ON component_states;
CREATE TRIGGER component_states_updated_at
    BEFORE UPDATE ON component_states
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

COMMIT;
