-- ================================================================
-- DesignRationaleLens: 表示枠の端に来たらその場で止まるレイヤー（プロトタイプ）
-- 000〜020 を実行済みの場合はこのファイルを追加で実行してください。
-- Supabase の SQL Editor、または psql で実行してください。何度実行しても同じ状態になります。
--
--   prototype_page_settings.sticky_layers … 最初はほかの要素と一緒にスクロールし、
--     スクロールして表示枠の端に来たら、そこで止まるレイヤー
--     [{ "layerNodeId": "<layer_nodes.id>", "edge": "top" | "bottom", "keepAfterStuck": true | false }, ...]
--     例: 商品詳細の「カートに入れる」ボタン。下端に来たら固定し、以降はずっと表示する
--         （edge = "bottom", keepAfterStuck = true）
-- ================================================================

BEGIN;

ALTER TABLE prototype_page_settings ADD COLUMN IF NOT EXISTS sticky_layers JSONB NOT NULL DEFAULT '[]';

ALTER TABLE prototype_page_settings DROP CONSTRAINT IF EXISTS prototype_page_settings_sticky_layers_check;
ALTER TABLE prototype_page_settings ADD CONSTRAINT prototype_page_settings_sticky_layers_check
    CHECK (jsonb_typeof(sticky_layers) = 'array');

COMMIT;
