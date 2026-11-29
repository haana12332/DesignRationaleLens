-- ================================================================
-- DesignRationaleLens: オーバレイの表示場所
-- 000〜027 を実行済みの場合はこのファイルを追加で実行してください。
-- Supabase の SQL Editor、または psql で実行してください。何度実行しても同じ状態になります。
--
--   overlays.position_type … 表示枠の中のどこに重ねるか（Figma のオーバレイの位置と同じ選択肢＋手動）
--     center / top_left / top_center / top_right / bottom_left / bottom_center / bottom_right / manual
--   overlays.position_x / position_y … 手動のとき、表示枠の左上からの位置（px）。選択肢のときは 0
--
--   以前のオーバレイは、それまでのプレビューの見え方に合わせる（スライドインは下中央、ほかは中央）。
-- ================================================================

BEGIN;

ALTER TABLE overlays
    ADD COLUMN IF NOT EXISTS position_type TEXT,
    ADD COLUMN IF NOT EXISTS position_x DOUBLE PRECISION NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS position_y DOUBLE PRECISION NOT NULL DEFAULT 0;

UPDATE overlays
SET position_type = CASE WHEN appearance = 'slide_in' THEN 'bottom_center' ELSE 'center' END
WHERE position_type IS NULL;

ALTER TABLE overlays ALTER COLUMN position_type SET DEFAULT 'center';
ALTER TABLE overlays ALTER COLUMN position_type SET NOT NULL;

ALTER TABLE overlays DROP CONSTRAINT IF EXISTS overlays_position_type_check;
ALTER TABLE overlays ADD CONSTRAINT overlays_position_type_check CHECK (
    position_type IN ('center', 'top_left', 'top_center', 'top_right', 'bottom_left', 'bottom_center', 'bottom_right', 'manual')
);

COMMIT;
