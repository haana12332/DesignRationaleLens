-- DesignRationaleLens: GUI の属性（attribute）
-- 000〜006 を実行済みの場合はこのファイルを追加で実行してください。
-- Supabase の SQL Editor、または psql で実行してください。
--
--   layer_nodes ── attribute（1 属性 = 1 行。EAV）
--                    └─ source → attribute（この属性に影響を与えている別の属性）
--
--   attribute_type ごとの値の形は frontend/src/domain/designDecision/types/ が元。
--   Figma 由来の属性（x, y, width, fill, characters …）は、SVG の取り込み時にアプリが自動で入れる。
--
-- すでに attribute テーブルがある DB でも実行できる（足りない列・制約だけを足す）。

BEGIN;

CREATE TABLE IF NOT EXISTS attribute (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    layer_node_id UUID NOT NULL,
    -- 値なし（link_source）・自動（line_height）は NULL
    value         JSONB,
    source        UUID
);

-- どの属性か（x / fill / characters …）。これがないと行の意味が分からない
ALTER TABLE attribute ADD COLUMN IF NOT EXISTS attribute_type TEXT;
DO $$
BEGIN
    -- 既存の行に attribute_type がなければ NOT NULL にできないので、そのときは手で埋めてから再実行する
    IF NOT EXISTS (SELECT 1 FROM attribute WHERE attribute_type IS NULL) THEN
        ALTER TABLE attribute ALTER COLUMN attribute_type SET NOT NULL;
    ELSE
        RAISE NOTICE 'attribute_type が空の行があるため NOT NULL にしていません';
    END IF;
END $$;

-- gen_random_uuid() の既定値は誤り（存在しないノード・属性を指してしまう）なので外す
ALTER TABLE attribute ALTER COLUMN layer_node_id DROP DEFAULT;
ALTER TABLE attribute ALTER COLUMN source DROP DEFAULT;

-- 値なし（link_source）・自動（line_height）は NULL で表す
-- （Supabase は JSON の null を SQL の NULL として保存するため、NOT NULL だと保存できない）
ALTER TABLE attribute ALTER COLUMN value DROP NOT NULL;

-- 外部キー: ノードが消えたら属性も消す / 影響元の属性が消えたら source を空にする
ALTER TABLE attribute
    DROP CONSTRAINT IF EXISTS attribute_layer_node_id_fkey,
    DROP CONSTRAINT IF EXISTS attribute_source_fkey,
    DROP CONSTRAINT IF EXISTS attribute_source_not_self,
    DROP CONSTRAINT IF EXISTS attribute_layer_node_id_attribute_type_key;

ALTER TABLE attribute
    ADD CONSTRAINT attribute_layer_node_id_fkey
        FOREIGN KEY (layer_node_id) REFERENCES layer_nodes(id) ON DELETE CASCADE,
    ADD CONSTRAINT attribute_source_fkey
        FOREIGN KEY (source) REFERENCES attribute(id) ON DELETE SET NULL,
    -- 自分自身を影響元にはできない
    ADD CONSTRAINT attribute_source_not_self CHECK (source IS NULL OR source <> id),
    -- 同じノードに同じ attribute_type は 1 行だけ（取り込みを何度やっても重複しない）
    ADD CONSTRAINT attribute_layer_node_id_attribute_type_key UNIQUE (layer_node_id, attribute_type);

CREATE INDEX IF NOT EXISTS attribute_source_idx ON attribute(source);

ALTER TABLE attribute DISABLE ROW LEVEL SECURITY;

COMMIT;
