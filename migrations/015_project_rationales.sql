BEGIN;

-- project_id カラムを追加
ALTER TABLE rationale_comments
  ADD COLUMN IF NOT EXISTS project_id UUID
    REFERENCES projects(id) ON DELETE CASCADE;

-- 既存FK制約を削除して緩和した制約に置き換え
ALTER TABLE rationale_comments
  DROP CONSTRAINT IF EXISTS rationale_comments_exclusive_fk;

-- 新制約1: 4FKは0個か1個まで（2個以上は禁止）
ALTER TABLE rationale_comments
  ADD CONSTRAINT rationale_comments_max_one_fk CHECK (
    num_nonnulls(layer_node_id, attribute_id, screen_transition_id, overlay_id) <= 1
  );

-- 新制約2: project_id OR 既存FK のいずれかが必須
ALTER TABLE rationale_comments
  ADD CONSTRAINT rationale_comments_anchor_required CHECK (
    project_id IS NOT NULL
    OR num_nonnulls(layer_node_id, attribute_id, screen_transition_id, overlay_id) = 1
  );

-- project_id インデックス
CREATE INDEX IF NOT EXISTS rationale_comments_project_id_idx
  ON public.rationale_comments USING btree (project_id);

COMMIT;
