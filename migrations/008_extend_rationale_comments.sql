-- DesignRationaleLens: 設計根拠コメントの付け先を 3 種類に広げる
-- 000〜007 を実行済みの場合はこのファイルを追加で実行してください（attribute テーブルが必要）。
-- Supabase の SQL Editor、または psql で実行してください。
--
--   rationale_comments は次のどれか 1 つだけに付く（3 つの FK のうち NOT NULL はちょうど 1 つ）
--     layer_node_id             … ノード（デザインモード）
--     attribute_id              … GUI 属性（attribute）
--     prototype_interactions_id … 状態遷移リンク（プロトタイプモード）
--
-- 何度実行しても同じ状態になる。すでに列がある DB でも、既存の行はそのまま残る。

BEGIN;

-- ノード以外に付くコメントでは layer_node_id が NULL になる
ALTER TABLE rationale_comments ALTER COLUMN layer_node_id DROP NOT NULL;

ALTER TABLE rationale_comments
    ADD COLUMN IF NOT EXISTS attribute_id              UUID,
    ADD COLUMN IF NOT EXISTS prototype_interactions_id UUID;

-- 外部キー（付け先が消えたらコメントも消す）
ALTER TABLE rationale_comments
    DROP CONSTRAINT IF EXISTS rationale_comments_layer_node_id_fkey,
    DROP CONSTRAINT IF EXISTS rationale_comments_attribute_id_fkey,
    DROP CONSTRAINT IF EXISTS rationale_comments_prototype_interactions_id_fkey,
    DROP CONSTRAINT IF EXISTS rationale_comments_exclusive_fk;

ALTER TABLE rationale_comments
    ADD CONSTRAINT rationale_comments_layer_node_id_fkey
        FOREIGN KEY (layer_node_id) REFERENCES layer_nodes(id) ON DELETE CASCADE,
    ADD CONSTRAINT rationale_comments_attribute_id_fkey
        FOREIGN KEY (attribute_id) REFERENCES attribute(id) ON DELETE CASCADE,
    ADD CONSTRAINT rationale_comments_prototype_interactions_id_fkey
        FOREIGN KEY (prototype_interactions_id) REFERENCES prototype_interactions(id) ON DELETE CASCADE,
    -- 3 つの FK のうち、必ず 1 つだけが NOT NULL
    ADD CONSTRAINT rationale_comments_exclusive_fk
        CHECK (num_nonnulls(layer_node_id, attribute_id, prototype_interactions_id) = 1);

CREATE INDEX IF NOT EXISTS rationale_comments_layer_node_id_idx
    ON rationale_comments(layer_node_id);
CREATE INDEX IF NOT EXISTS rationale_comments_attribute_id_idx
    ON rationale_comments(attribute_id);
CREATE INDEX IF NOT EXISTS rationale_comments_prototype_interactions_id_idx
    ON rationale_comments(prototype_interactions_id);

DROP TRIGGER IF EXISTS rationale_comments_updated_at ON rationale_comments;
CREATE TRIGGER rationale_comments_updated_at
    BEFORE UPDATE ON rationale_comments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE rationale_comments DISABLE ROW LEVEL SECURITY;

COMMIT;
