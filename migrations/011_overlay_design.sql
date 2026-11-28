-- DesignRationaleLens: 「インタラクション設計」を「オーバレイ設計」に作り直す
-- 000〜009 を実行済みの場合はこのファイルを追加で実行してください（010 はメジャー機能とともに削除）。
-- Supabase の SQL Editor、または psql で実行してください。何度実行しても同じ状態になります。
--
--   1. 画面遷移リンクの改名
--        prototype_interactions             → screen_transitions（列 transition → animation）
--        rationale_comments.prototype_interactions_id → screen_transition_id
--   2. overlays（オーバレイ設計）を新しく作る
--        元の画面を残したまま、上に一時的なレイヤー（ErrorToast・ポップアップ・メニューなど）を重ねるもの
--   3. rationale_comments にオーバレイの付け先（overlay_id）を足す
--   4. 判断型 interaction（インタラクションの設計判断）をやめ、既存の設計根拠は determine_type = 'overlay' に移す
--        起点のノードに付いたまま残し、そのノードにオーバレイを作ったときにアプリがオーバレイへ付け替える
--   5. 判断型・属性型のマスタ（005）から interaction とそのリンク属性を消す

BEGIN;

-- ----------------------------------------------------------------
-- 1. 画面遷移リンクの改
-- ----------------------------------------------------------------
DO $$
BEGIN
    IF to_regclass('public.prototype_interactions') IS NOT NULL AND to_regclass('public.screen_transitions') IS NULL THEN
        ALTER TABLE prototype_interactions RENAME TO screen_transitions;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_name = 'screen_transitions' AND column_name = 'transition') THEN
        ALTER TABLE screen_transitions RENAME COLUMN transition TO animation;
    END IF;

    IF to_regclass('public.prototype_interactions_project_id_idx') IS NOT NULL THEN
        ALTER INDEX prototype_interactions_project_id_idx RENAME TO screen_transitions_project_id_idx;
    END IF;
    IF to_regclass('public.prototype_interactions_pkey') IS NOT NULL THEN
        ALTER TABLE screen_transitions RENAME CONSTRAINT prototype_interactions_pkey TO screen_transitions_pkey;
    END IF;
    IF to_regclass('public.prototype_interactions_source_layer_node_id_key') IS NOT NULL THEN
        ALTER TABLE screen_transitions
            RENAME CONSTRAINT prototype_interactions_source_layer_node_id_key TO screen_transitions_source_layer_node_id_key;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_name = 'rationale_comments' AND column_name = 'prototype_interactions_id') THEN
        ALTER TABLE rationale_comments RENAME COLUMN prototype_interactions_id TO screen_transition_id;
    END IF;
    IF to_regclass('public.rationale_comments_prototype_interactions_id_idx') IS NOT NULL THEN
        ALTER INDEX rationale_comments_prototype_interactions_id_idx RENAME TO rationale_comments_screen_transition_id_idx;
    END IF;
END $$;

-- 列の CHECK を名前ごと作り直す（自動で付いた名前は環境によって違うため）
ALTER TABLE screen_transitions
    DROP CONSTRAINT IF EXISTS prototype_interactions_trigger_check,
    DROP CONSTRAINT IF EXISTS prototype_interactions_action_check,
    DROP CONSTRAINT IF EXISTS prototype_interactions_transition_check,
    DROP CONSTRAINT IF EXISTS screen_transitions_trigger_check,
    DROP CONSTRAINT IF EXISTS screen_transitions_action_check,
    DROP CONSTRAINT IF EXISTS screen_transitions_animation_check;
ALTER TABLE screen_transitions
    ADD CONSTRAINT screen_transitions_trigger_check CHECK (trigger IN ('click')),
    ADD CONSTRAINT screen_transitions_action_check CHECK (action IN ('navigate', 'back', 'scroll_to')),
    ADD CONSTRAINT screen_transitions_animation_check
        CHECK (animation IN ('instant', 'dissolve', 'slide_left', 'slide_right'));

DROP TRIGGER IF EXISTS prototype_interactions_updated_at ON screen_transitions;
DROP TRIGGER IF EXISTS screen_transitions_updated_at ON screen_transitions;
CREATE TRIGGER screen_transitions_updated_at
    BEFORE UPDATE ON screen_transitions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE screen_transitions DISABLE ROW LEVEL SECURITY;


-- ----------------------------------------------------------------
-- 2. overlays: オーバレイ設計
--   screen_artifact_id  … 重ねる先の画面
--   overlay_artifact_id … 重ねる UI（Import した GUI 成果物）
--   source_layer_node_id … 遷移元コンポーネント（システムイベントのときは空でもよい）
--   trigger_type        … user_action（ユーザー操作） / system_event（システムイベント）
--   appearance          … fade_in / slide_in / popup
--   context_preserved   … 元の画面を保持する（オーバレイの定義なので常に true）
--   dismiss             … 消失の条件。[{ "type": "timeout", "ms": 3000 }, { "type": "outside_click" }, { "type": "close_button" }]
--   close_layer_node_id … 「×」にする重ねる UI の中のレイヤー（NULL なら右上に × を自動で付ける）
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS overlays (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id           UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    screen_artifact_id   UUID NOT NULL REFERENCES gui_artifacts(id) ON DELETE CASCADE,
    overlay_artifact_id  UUID NOT NULL REFERENCES gui_artifacts(id) ON DELETE CASCADE,
    source_layer_node_id UUID REFERENCES layer_nodes(id) ON DELETE CASCADE,
    name                 TEXT NOT NULL DEFAULT '',
    trigger_type         TEXT NOT NULL DEFAULT 'user_action'
        CONSTRAINT overlays_trigger_type_check CHECK (trigger_type IN ('user_action', 'system_event')),
    trigger_detail       TEXT NOT NULL DEFAULT '',
    appearance           TEXT NOT NULL DEFAULT 'fade_in'
        CONSTRAINT overlays_appearance_check CHECK (appearance IN ('fade_in', 'slide_in', 'popup')),
    context_preserved    BOOLEAN NOT NULL DEFAULT true
        CONSTRAINT overlays_context_preserved_check CHECK (context_preserved),
    dismiss              JSONB NOT NULL DEFAULT '[]'::jsonb
        CONSTRAINT overlays_dismiss_check CHECK (jsonb_typeof(dismiss) = 'array'),
    close_layer_node_id  UUID REFERENCES layer_nodes(id) ON DELETE SET NULL,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- ユーザー操作なら遷移元コンポーネントが要る
    CONSTRAINT overlays_source_check CHECK (trigger_type = 'system_event' OR source_layer_node_id IS NOT NULL),
    -- 自分の画面には重ねない
    CONSTRAINT overlays_not_self CHECK (screen_artifact_id <> overlay_artifact_id)
);

CREATE INDEX IF NOT EXISTS overlays_project_id_idx ON overlays(project_id);
-- 1 つのレイヤーにオーバレイは 1 つ
CREATE UNIQUE INDEX IF NOT EXISTS overlays_source_layer_node_id_key
    ON overlays(source_layer_node_id) WHERE source_layer_node_id IS NOT NULL;

DROP TRIGGER IF EXISTS overlays_updated_at ON overlays;
CREATE TRIGGER overlays_updated_at
    BEFORE UPDATE ON overlays
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE overlays DISABLE ROW LEVEL SECURITY;


-- ----------------------------------------------------------------
-- 3. rationale_comments: 付け先を 4 種類にする
--   layer_node_id / attribute_id / screen_transition_id / overlay_id のうち、ちょうど 1 つだけが NOT NULL
-- ----------------------------------------------------------------
ALTER TABLE rationale_comments ADD COLUMN IF NOT EXISTS overlay_id UUID;

ALTER TABLE rationale_comments
    DROP CONSTRAINT IF EXISTS rationale_comments_prototype_interactions_id_fkey,
    DROP CONSTRAINT IF EXISTS rationale_comments_screen_transition_id_fkey,
    DROP CONSTRAINT IF EXISTS rationale_comments_overlay_id_fkey,
    DROP CONSTRAINT IF EXISTS rationale_comments_exclusive_fk;

ALTER TABLE rationale_comments
    ADD CONSTRAINT rationale_comments_screen_transition_id_fkey
        FOREIGN KEY (screen_transition_id) REFERENCES screen_transitions(id) ON DELETE CASCADE,
    ADD CONSTRAINT rationale_comments_overlay_id_fkey
        FOREIGN KEY (overlay_id) REFERENCES overlays(id) ON DELETE CASCADE,
    ADD CONSTRAINT rationale_comments_exclusive_fk
        CHECK (num_nonnulls(layer_node_id, attribute_id, screen_transition_id, overlay_id) = 1);

CREATE INDEX IF NOT EXISTS rationale_comments_screen_transition_id_idx ON rationale_comments(screen_transition_id);
CREATE INDEX IF NOT EXISTS rationale_comments_overlay_id_idx ON rationale_comments(overlay_id);


-- ----------------------------------------------------------------
-- 4. 判断型 interaction → overlay（オーバレイ設計の設計根拠）
-- ----------------------------------------------------------------
ALTER TABLE rationale_comments DROP CONSTRAINT IF EXISTS rationale_comments_determine_type_check;

UPDATE rationale_comments SET determine_type = 'overlay' WHERE determine_type = 'interaction';

ALTER TABLE rationale_comments
    ADD CONSTRAINT rationale_comments_determine_type_check CHECK (
        determine_type IS NULL OR determine_type IN (
            'static_property', 'child_composition', 'object_purpose', 'dynamic_property',
            'state_transition', 'arrangement', 'class_or_token_purpose', 'class_or_token_reuse',
            'state', 'data_input', 'target_device',
            'overlay'
        )
    );


-- ----------------------------------------------------------------
-- 5. 判断型・属性型のマスタ（005 を実行した環境だけ）から interaction を消す
-- ----------------------------------------------------------------
DO $$
BEGIN
    IF to_regclass('public.design_decisions') IS NOT NULL THEN
        DELETE FROM design_decisions WHERE determine_type = 'interaction';
    END IF;
    IF to_regclass('public.gui_attributes') IS NOT NULL THEN
        DELETE FROM gui_attributes WHERE attribute_type IN ('link_source', 'hit_area', 'trigger', 'transition_method');
    END IF;
    IF to_regclass('public.attribute_type_decision_types') IS NOT NULL THEN
        DELETE FROM attribute_type_decision_types WHERE determine_type = 'interaction';
    END IF;
    IF to_regclass('public.attribute_types') IS NOT NULL THEN
        DELETE FROM attribute_types WHERE code IN ('link_source', 'hit_area', 'trigger', 'transition_method');
    END IF;
    IF to_regclass('public.design_decision_types') IS NOT NULL THEN
        DELETE FROM design_decision_types WHERE code = 'interaction';
    END IF;
END $$;

-- gui_attributes の検査関数は本文で表の名前を使っているので、新しい名前で作り直す（005 を実行した環境だけ）
DO $$
BEGIN
    IF to_regclass('public.gui_attributes') IS NULL THEN
        RETURN;
    END IF;
    EXECUTE $fn$
CREATE OR REPLACE FUNCTION check_gui_attribute()
RETURNS TRIGGER AS $body$
DECLARE
    t          attribute_types%ROWTYPE;
    n          layer_nodes%ROWTYPE;
    v_artifact UUID;
BEGIN
    IF num_nonnulls(NEW.node_id, NEW.link_id) <> 1 THEN
        RETURN NEW;
    END IF;

    SELECT * INTO t FROM attribute_types WHERE code = NEW.attribute_type;
    IF NOT FOUND THEN
        RETURN NEW;
    END IF;

    IF NEW.node_id IS NOT NULL THEN
        IF NOT ('node' = ANY(t.owners)) THEN
            RAISE EXCEPTION '属性「%」はノードには付けられません', t.code USING ERRCODE = 'DR003';
        END IF;
        SELECT * INTO n FROM layer_nodes WHERE id = NEW.node_id;
        v_artifact := n.gui_artifact_id;
        IF t.node_kinds IS NOT NULL AND n.node_kind IS NOT NULL AND NOT (n.node_kind = ANY(t.node_kinds)) THEN
            RAISE EXCEPTION '属性「%」は % のノードには付けられません', t.code, n.node_kind USING ERRCODE = 'DR003';
        END IF;
        IF t.layer_types IS NOT NULL AND NOT (n.layer = ANY(t.layer_types)) THEN
            RAISE EXCEPTION '属性「%」は % の層には付けられません', t.code, n.layer USING ERRCODE = 'DR003';
        END IF;
    ELSE
        IF NOT ('link' = ANY(t.owners)) THEN
            RAISE EXCEPTION '属性「%」はリンクには付けられません', t.code USING ERRCODE = 'DR003';
        END IF;
        SELECT ln.gui_artifact_id INTO v_artifact
            FROM screen_transitions st JOIN layer_nodes ln ON ln.id = st.source_layer_node_id
            WHERE st.id = NEW.link_id;
    END IF;

    IF v_artifact IS NOT NULL AND v_artifact <> NEW.gui_artifact_id THEN
        RAISE EXCEPTION 'gui_artifact_id が属性の持ち主のページと一致しません' USING ERRCODE = 'DR003';
    END IF;

    IF t.value_json_types IS NOT NULL
       AND NOT (COALESCE(jsonb_typeof(NEW.value), 'null') = ANY(t.value_json_types)) THEN
        RAISE EXCEPTION '属性「%」の値の形が違います（期待: %）', t.code, t.value_shape USING ERRCODE = 'DR003';
    END IF;

    IF NEW.source = 'figma' AND NOT t.figma_origin THEN
        RAISE EXCEPTION '属性「%」は Figma 由来ではないため source = figma にできません', t.code USING ERRCODE = 'DR003';
    END IF;

    RETURN NEW;
END;
$body$ LANGUAGE plpgsql;
$fn$;
END $$;

COMMIT;
