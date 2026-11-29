-- ================================================================
-- DesignRationaleLens: 状態（状態グループの 1 要素）そのものに設計根拠を付ける
-- 000〜023 を実行済みの場合はこのファイルを追加で実行してください。
-- Supabase の SQL Editor、または psql で実行してください。何度実行しても同じ状態になります。
--
--   rationale_comments.component_state_id … 状態（component_states）に付いた設計根拠
--     記録できる判断型は「状態の設計判断（state）」だけで、記録するのはコメント 1 つ
--     （アプリ側で検査する）。状態をグループから外すと、その状態の設計根拠も消える。
--   付け先の列（layer_node_id / attribute_id / screen_transition_id / overlay_id / component_state_id）は
--   0 個か 1 個まで。どれもなければ project_id が必須（015 の制約に component_state_id を足したもの）。
-- ================================================================

BEGIN;

ALTER TABLE rationale_comments ADD COLUMN IF NOT EXISTS component_state_id UUID;

ALTER TABLE rationale_comments
    DROP CONSTRAINT IF EXISTS rationale_comments_component_state_id_fkey,
    DROP CONSTRAINT IF EXISTS rationale_comments_exclusive_fk,
    DROP CONSTRAINT IF EXISTS rationale_comments_max_one_fk,
    DROP CONSTRAINT IF EXISTS rationale_comments_anchor_required;

ALTER TABLE rationale_comments
    ADD CONSTRAINT rationale_comments_component_state_id_fkey
        FOREIGN KEY (component_state_id) REFERENCES component_states(id) ON DELETE CASCADE,
    ADD CONSTRAINT rationale_comments_max_one_fk CHECK (
        num_nonnulls(layer_node_id, attribute_id, screen_transition_id, overlay_id, component_state_id) <= 1
    ),
    ADD CONSTRAINT rationale_comments_anchor_required CHECK (
        project_id IS NOT NULL
        OR num_nonnulls(layer_node_id, attribute_id, screen_transition_id, overlay_id, component_state_id) = 1
    );

CREATE INDEX IF NOT EXISTS rationale_comments_component_state_id_idx ON rationale_comments(component_state_id);

COMMIT;
