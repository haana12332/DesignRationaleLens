-- ================================================================
-- DesignRationaleLens: コンポーネントごとのスクロール（プロトタイプ）
-- 000〜012 を実行済みの場合はこのファイルを追加で実行してください。
-- Supabase の SQL Editor、または psql で実行してください。何度実行しても同じ状態になります。
--
--   prototype_page_settings.scroll_layers … ページの中で、それだけでスクロールするコンポーネント
--     [{ "layerNodeId": "<layer_nodes.id>", "direction": "vertical" | "horizontal" | "both" }, ...]
--     例: 横に並んだカード（カルーセル）を横スクロール、地図のように縦横どちらにも動かせる部品
-- ================================================================

BEGIN;

ALTER TABLE prototype_page_settings ADD COLUMN IF NOT EXISTS scroll_layers JSONB NOT NULL DEFAULT '[]';

ALTER TABLE prototype_page_settings DROP CONSTRAINT IF EXISTS prototype_page_settings_scroll_layers_check;
ALTER TABLE prototype_page_settings ADD CONSTRAINT prototype_page_settings_scroll_layers_check
    CHECK (jsonb_typeof(scroll_layers) = 'array');

COMMIT;
