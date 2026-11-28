-- DesignRationaleLens: GUI 属性（EAV）・設計時の判断型・設計根拠
-- 000〜004 を実行済みの場合はこのファイルを追加で実行してください。
-- Supabase の SQL Editor、または psql で実行してください。
--
--   gui_artifacts
--    ├─ layer_nodes（ノード）──────────┐
--    └─ prototype_interactions（リンク）┴─ gui_attributes（属性。どちらか一方に付く）
--                                              └─ design_decisions（設計根拠。最初はコメントのみ）
--   マスタ: design_decision_types（判断型 12 種） / attribute_types（属性の種類）
--           attribute_type_decision_types（どの判断型がどの属性に付くか）
--
-- 判断型と属性の定義はフロントの frontend/src/domain/designDecision/types/ が元。
-- 片方を変えたら、もう片方も合わせること。

BEGIN;

-- ----------------------------------------------------------------
-- 旧版の 005 を実行済みの場合の片付け
--   旧版で作った表・列だけを消す（この版で作った表は、再実行しても消さない）。
--   旧版の表・列にはアプリからまだ書き込んでいないため、消しても失われるデータはない想定。
-- ----------------------------------------------------------------
DROP TRIGGER IF EXISTS rationale_comments_decision_type_check ON rationale_comments;
DROP FUNCTION IF EXISTS check_rationale_decision_type();
ALTER TABLE rationale_comments
    DROP CONSTRAINT IF EXISTS rationale_comments_target_check,
    DROP CONSTRAINT IF EXISTS rationale_comments_payload_check,
    DROP COLUMN IF EXISTS gui_attribute_id,
    DROP COLUMN IF EXISTS interaction_id,
    DROP COLUMN IF EXISTS decision_type,
    DROP COLUMN IF EXISTS payload,
    DROP COLUMN IF EXISTS payload_version;
-- rationale_comments は元どおりレイヤー必須に戻す。
-- ただし 007（付け先を 3 種類に広げる）を実行済みなら、ノード以外に付くコメントがあるので戻さない
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'rationale_comments' AND column_name = 'prototype_interactions_id') THEN
        ALTER TABLE rationale_comments ALTER COLUMN layer_node_id SET NOT NULL;
    END IF;
END $$;

DO $$
BEGIN
    -- 旧版の gui_attributes（layer_node_id 列を持つ）
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_name = 'gui_attributes' AND column_name = 'layer_node_id') THEN
        DROP TABLE gui_attributes;
    END IF;
    -- 旧版の design_decision_types（process_categories または attach_to 列を持つ）
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_name = 'design_decision_types' AND column_name IN ('process_categories', 'attach_to')) THEN
        DROP TABLE design_decision_types;
    END IF;
END $$;

-- ----------------------------------------------------------------
-- design_decision_types: 設計時の判断型（12 種のマスタ）
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS design_decision_types (
    code             TEXT PRIMARY KEY,               -- DetermineTypes（例: static_property）
    sort_order       INT  NOT NULL UNIQUE,           -- 表の #
    name             TEXT NOT NULL,                  -- 用語
    definition       TEXT NOT NULL,                  -- 定義・対象内容
    review_questions TEXT NOT NULL DEFAULT ''        -- レビュー者が抱く疑問（代表例）
);
ALTER TABLE design_decision_types DISABLE ROW LEVEL SECURITY;


-- ----------------------------------------------------------------
-- attribute_types: 属性の種類（attribute_type のマスタ）
--   value_shape:      値の形（説明用）
--   value_json_types: 値の JSON の種類。NULL なら形が未定で検査しない
--   owners:           ノード（node）・リンク（link）のどちらに付くか
--   node_kinds:       付けられるノードの種類。NULL ならすべて
--   layer_types:      付けられるノードの層。NULL ならすべて
--   figma_origin:     Figma 由来の属性か（source = figma になれるのはこれだけ）
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS attribute_types (
    code             TEXT PRIMARY KEY,
    sort_order       INT  NOT NULL UNIQUE,
    definition       TEXT NOT NULL,
    value_shape      TEXT NOT NULL,
    value_json_types TEXT[]
        CHECK (value_json_types <@ ARRAY['number', 'string', 'boolean', 'array', 'object', 'null']),
    owners           TEXT[] NOT NULL
        CHECK (cardinality(owners) > 0 AND owners <@ ARRAY['node', 'link']),
    node_kinds       TEXT[]
        CHECK (node_kinds <@ ARRAY['frame', 'rectangle', 'ellipse', 'vector', 'text', 'image']),
    layer_types      TEXT[]
        CHECK (layer_types <@ ARRAY['page', 'template', 'organism', 'molecule', 'atom']),
    figma_origin     BOOLEAN NOT NULL DEFAULT false
);
ALTER TABLE attribute_types DISABLE ROW LEVEL SECURITY;


-- ----------------------------------------------------------------
-- attribute_type_decision_types: 判断型と属性の対応（多対多）
--   class_or_token のように、1 つの属性に複数の判断型が付くことがある
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS attribute_type_decision_types (
    attribute_type TEXT NOT NULL REFERENCES attribute_types(code) ON DELETE CASCADE,
    determine_type TEXT NOT NULL REFERENCES design_decision_types(code) ON DELETE CASCADE,
    PRIMARY KEY (attribute_type, determine_type)
);
ALTER TABLE attribute_type_decision_types DISABLE ROW LEVEL SECURITY;


-- ----------------------------------------------------------------
-- 初期データ（frontend/src/domain/designDecision から生成）
--   値の形などを変えたら、ドメインのファイルとここの両方を合わせること。
-- ----------------------------------------------------------------
INSERT INTO design_decision_types (code, sort_order, name, definition, review_questions) VALUES
    ('static_property', 1, '静的プロパティの調整判断',
     'オブジェクトの寸法・座標・余白・色・タイポグラフィーなど、静的な視覚プロパティを決定する判断',
     'この寸法・座標は何から制約を受けているのか？ 制約理由は？'),
    ('child_composition', 2, '各下位オブジェクトの必要性と組み合わせ採用判断',
     '設計対象に必要な下位オブジェクト（フレーム・分子・原子）を特定し、その組み合わせを採用するかを決定する判断',
     'なぜこの組み合わせなのか？ なぜこれが必要なのか？'),
    ('object_purpose', 3, 'オブジェクトの目的の明示',
     'オブジェクト・状態・遷移リンクに名前を付け、その目的を明示する判断',
     'このオブジェクトの目的は？'),
    ('dynamic_property', 4, '動的プロパティの調整判断',
     '条件に応じた表示・非表示、スクロール時の挙動、レスポンシブ対応など、動的な振る舞いを決定する判断',
     'どのような条件で表示が切り替わるのか？ 枠が広がると中はどうなるのか？'),
    ('state_transition', 5, '状態遷移の設計判断',
     '操作によって引き起こされる遷移先・アニメーション・初期状態・戻り時の状態・渡す値など、状態遷移の全挙動を決定する判断',
     'この操作は他のどこに影響するのか？ 戻ってきたとき、どの状態が残っているのか？'),
    ('arrangement', 6, 'オブジェクトの配置（順序・間隔）の判断',
     '画面内における要素の並び順と間隔を決定する判断（※Auto Layoutなどのレイアウト属性に紐づく）',
     'どうしてこの順序なのか？ なぜこの2つは近いのか？'),
    ('class_or_token_purpose', 7, 'クラス・デザイントークンの目的の明示',
     'クラスやデザイントークンに名前を付け、その目的と使用意図を明示する判断',
     'このクラスの目的は？ 使用場所は？'),
    ('class_or_token_reuse', 8, '既存クラス・デザイントークンの使用判断',
     '既存のクラスやデザイントークンをそのまま流用するかどうかを決定する判断',
     '採用理由は？'),
    ('interaction', 9, 'インタラクションの設計判断',
     'ユーザー操作の起点となるオブジェクト・操作領域・トリガーおよび遷移方法を決定する判断',
     'その操作で遷移するとユーザーに分かるのか？'),
    ('state', 10, '状態の設計判断',
     'オブジェクトに追加するバリアント（状態）とその発生条件を決定する判断',
     'この状態はいつ現れるのか？'),
    ('data_input', 11, 'データ入力の設計判断',
     '入力フィールドの仕様・選択の制約・検証ルールを決定する判断',
     '何をどう入力すればいいのか？ なぜその制限なのか？'),
    ('target_device', 12, '想定デバイスの選択判断',
     '設計の前提となる対象デバイスを選択・決定する判断（全体を包むフレームや画面サイズに紐づく）',
     'なぜこのデバイスを前提にしているのか？')
ON CONFLICT (code) DO UPDATE SET
    sort_order       = EXCLUDED.sort_order,
    name             = EXCLUDED.name,
    definition       = EXCLUDED.definition,
    review_questions = EXCLUDED.review_questions;

INSERT INTO attribute_types (code, sort_order, definition, value_shape, value_json_types, owners, node_kinds, layer_types, figma_origin) VALUES
    ('x', 1, '親からの相対 x 座標（px）。ページはキャンバス上の絶対座標', 'number', ARRAY['number'],
     ARRAY['node'], NULL, NULL, true),
    ('y', 2, '親からの相対 y 座標（px）。ページはキャンバス上の絶対座標', 'number', ARRAY['number'],
     ARRAY['node'], NULL, NULL, true),
    ('width', 3, '幅（px）', 'number', ARRAY['number'],
     ARRAY['node'], NULL, NULL, true),
    ('height', 4, '高さ（px）', 'number', ARRAY['number'],
     ARRAY['node'], NULL, NULL, true),
    ('opacity', 5, '不透明度', 'number（0〜1）', ARRAY['number'],
     ARRAY['node'], NULL, NULL, true),
    ('fill', 6, '塗り。複数を重ねられる（text は文字色）', '{ "color": "#RRGGBB", "opacity": number }[]', ARRAY['array'],
     ARRAY['node'], ARRAY['frame', 'rectangle', 'ellipse', 'vector', 'text'], NULL, true),
    ('stroke', 7, '線', '{ "color": "#RRGGBB", "weight": number }[]', ARRAY['array'],
     ARRAY['node'], ARRAY['frame', 'rectangle', 'ellipse', 'vector'], NULL, true),
    ('corner_radius', 8, '角丸。4隅が同じなら数値、違えば配列', 'number または number[]', ARRAY['number', 'array'],
     ARRAY['node'], ARRAY['frame', 'rectangle'], NULL, true),
    ('path', 9, '図形の形（SVG の d）', 'string', ARRAY['string'],
     ARRAY['node'], ARRAY['vector'], NULL, true),
    ('image_ref', 10, '画像の参照（保存先のパス）', 'string', ARRAY['string'],
     ARRAY['node'], ARRAY['image'], NULL, true),
    ('characters', 11, '文字列', 'string', ARRAY['string'],
     ARRAY['node'], ARRAY['text'], NULL, true),
    ('font_family', 12, 'フォント', 'string', ARRAY['string'],
     ARRAY['node'], ARRAY['text'], NULL, true),
    ('font_size', 13, '文字サイズ（px）', 'number', ARRAY['number'],
     ARRAY['node'], ARRAY['text'], NULL, true),
    ('font_weight', 14, '文字の太さ', 'number（100〜900）', ARRAY['number'],
     ARRAY['node'], ARRAY['text'], NULL, true),
    ('line_height', 15, '行の高さ（px）。自動なら null', 'number または 値なし（null）', ARRAY['number', 'null'],
     ARRAY['node'], ARRAY['text'], NULL, true),
    ('letter_spacing', 16, '文字間隔（px）', 'number', ARRAY['number'],
     ARRAY['node'], ARRAY['text'], NULL, true),
    ('text_align', 17, '揃え', '"left" / "center" / "right"', ARRAY['string'],
     ARRAY['node'], ARRAY['text'], NULL, true),
    ('padding', 18, '内側の余白', '未定', NULL,
     ARRAY['node'], NULL, ARRAY['template', 'organism', 'molecule', 'atom'], false),
    ('composition', 19, '下位オブジェクトの組み合わせ', '未定', NULL,
     ARRAY['node'], NULL, ARRAY['page', 'template', 'organism', 'molecule'], false),
    ('purpose', 20, 'オブジェクト・リンクの目的', 'string', ARRAY['string'],
     ARRAY['node', 'link'], NULL, NULL, false),
    ('visibility', 21, '表示・非表示の条件', '未定', NULL,
     ARRAY['node'], NULL, ARRAY['template', 'organism', 'molecule', 'atom'], false),
    ('scroll_behavior', 22, 'スクロール時の挙動', '未定', NULL,
     ARRAY['node'], NULL, ARRAY['template', 'organism', 'molecule', 'atom'], false),
    ('responsive', 23, 'レスポンシブ対応', '未定', NULL,
     ARRAY['node'], NULL, ARRAY['template', 'organism', 'molecule', 'atom'], false),
    ('impact_scope', 24, '状態変化が及ぶ範囲', '{ "scope": "self" / "others", "affected_node_ids": uuid[] }', ARRAY['object'],
     ARRAY['link'], NULL, NULL, false),
    ('animation', 25, '遷移のアニメーション', '{ "type": string, "duration_ms": number }', ARRAY['object'],
     ARRAY['link'], NULL, NULL, false),
    ('initial_state', 26, '遷移先の初期状態', 'string', ARRAY['string'],
     ARRAY['link'], NULL, NULL, false),
    ('source_handling', 27, '遷移元を残すか', '"keep" / "discard"', ARRAY['string'],
     ARRAY['link'], NULL, NULL, false),
    ('return_state', 28, '戻ったときに状態を保持するか', '"preserve" / "reset"', ARRAY['string'],
     ARRAY['link'], NULL, NULL, false),
    ('passed_values', 29, '遷移時に受け渡す値', 'string[]', ARRAY['array'],
     ARRAY['link'], NULL, NULL, false),
    ('order', 30, '並び順', '未定', NULL,
     ARRAY['node'], NULL, ARRAY['template', 'organism', 'molecule'], false),
    ('gap', 31, '要素の間隔', '未定', NULL,
     ARRAY['node'], NULL, ARRAY['template', 'organism', 'molecule'], false),
    ('class_or_token', 32, '使っているクラス・デザイントークン', '未定', NULL,
     ARRAY['node'], NULL, NULL, false),
    ('link_source', 33, '遷移の起点オブジェクト', '値なし（null）', ARRAY['null'],
     ARRAY['link'], NULL, NULL, false),
    ('hit_area', 34, '見た目とは別に確保した操作領域', '{ "width": number, "height": number }', ARRAY['object'],
     ARRAY['link'], NULL, NULL, false),
    ('trigger', 35, 'トリガーとなる操作', '"click" / "hover"', ARRAY['string'],
     ARRAY['link'], NULL, NULL, false),
    ('transition_method', 36, '遷移の種類', '"replace" / "overlay" / "back"', ARRAY['string'],
     ARRAY['link'], NULL, NULL, false),
    ('variant', 37, 'バリアント（状態）とその発生条件', '未定', NULL,
     ARRAY['node'], NULL, ARRAY['organism', 'molecule', 'atom'], false),
    ('input_format', 38, '入力フィールドの仕様', '未定', NULL,
     ARRAY['node'], NULL, ARRAY['molecule', 'atom'], false),
    ('selection_rule', 39, '選択の制約', '未定', NULL,
     ARRAY['node'], NULL, ARRAY['molecule', 'atom'], false),
    ('validation_rule', 40, '検証ルール', '未定', NULL,
     ARRAY['node'], NULL, ARRAY['molecule', 'atom'], false),
    ('target_device', 41, '想定する対象デバイス', '未定', NULL,
     ARRAY['node'], NULL, NULL, false)
ON CONFLICT (code) DO UPDATE SET
    sort_order       = EXCLUDED.sort_order,
    definition       = EXCLUDED.definition,
    value_shape      = EXCLUDED.value_shape,
    value_json_types = EXCLUDED.value_json_types,
    owners           = EXCLUDED.owners,
    node_kinds       = EXCLUDED.node_kinds,
    layer_types      = EXCLUDED.layer_types,
    figma_origin     = EXCLUDED.figma_origin;

INSERT INTO attribute_type_decision_types (attribute_type, determine_type) VALUES
    ('x', 'static_property'),
    ('y', 'static_property'),
    ('width', 'static_property'),
    ('height', 'static_property'),
    ('opacity', 'static_property'),
    ('fill', 'static_property'),
    ('stroke', 'static_property'),
    ('corner_radius', 'static_property'),
    ('path', 'static_property'),
    ('image_ref', 'static_property'),
    ('characters', 'static_property'),
    ('font_family', 'static_property'),
    ('font_size', 'static_property'),
    ('font_weight', 'static_property'),
    ('line_height', 'static_property'),
    ('letter_spacing', 'static_property'),
    ('text_align', 'static_property'),
    ('padding', 'static_property'),
    ('composition', 'child_composition'),
    ('purpose', 'object_purpose'),
    ('visibility', 'dynamic_property'),
    ('scroll_behavior', 'dynamic_property'),
    ('responsive', 'dynamic_property'),
    ('impact_scope', 'state_transition'),
    ('animation', 'state_transition'),
    ('initial_state', 'state_transition'),
    ('source_handling', 'state_transition'),
    ('return_state', 'state_transition'),
    ('passed_values', 'state_transition'),
    ('order', 'arrangement'),
    ('gap', 'arrangement'),
    ('class_or_token', 'class_or_token_purpose'),
    ('class_or_token', 'class_or_token_reuse'),
    ('link_source', 'interaction'),
    ('hit_area', 'interaction'),
    ('trigger', 'interaction'),
    ('transition_method', 'interaction'),
    ('variant', 'state'),
    ('input_format', 'data_input'),
    ('selection_rule', 'data_input'),
    ('validation_rule', 'data_input'),
    ('target_device', 'target_device')
ON CONFLICT DO NOTHING;


-- ----------------------------------------------------------------
-- layer_nodes に Figma のノードの種類を追加
--   NULL は「まだ分からない」（今の SVG 取り込みは入れていない）。NULL のノードは種類の検査を省く。
-- ----------------------------------------------------------------
ALTER TABLE layer_nodes
    ADD COLUMN IF NOT EXISTS node_kind TEXT
        CHECK (node_kind IN ('frame', 'rectangle', 'ellipse', 'vector', 'text', 'image'));


-- ----------------------------------------------------------------
-- gui_attributes: GUI の属性（EAV: Entity-Attribute-Value。1 属性 = 1 行）
--   ノード（node_id）かリンク（link_id）のどちらか一方だけに付く。
--   value: attribute_type ごとに決めた形の JSON。「値なし」の属性は null。
--   source: figma（Figma から取り込んだ値） / manual（研究者が入力した値）
--     同じページを再インポートしたときは source = figma の行だけを更新し、manual の行は残す。
--   x / y は親からの相対座標。絶対座標は祖先の x / y を足して求める。
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS gui_attributes (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    gui_artifact_id UUID NOT NULL REFERENCES gui_artifacts(id) ON DELETE CASCADE,
    node_id         UUID REFERENCES layer_nodes(id) ON DELETE CASCADE,
    link_id         UUID REFERENCES prototype_interactions(id) ON DELETE CASCADE,
    attribute_type  TEXT NOT NULL REFERENCES attribute_types(code),
    value           JSONB,
    source          TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('figma', 'manual')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT gui_attributes_owner_check CHECK (num_nonnulls(node_id, link_id) = 1)
);
ALTER TABLE gui_attributes DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS gui_attributes_gui_artifact_id_idx ON gui_attributes(gui_artifact_id);
-- 同じノード（またはリンク）に同じ attribute_type は 1 行だけ
CREATE UNIQUE INDEX IF NOT EXISTS gui_attributes_node_type_idx
    ON gui_attributes(node_id, attribute_type) WHERE node_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS gui_attributes_link_type_idx
    ON gui_attributes(link_id, attribute_type) WHERE link_id IS NOT NULL;

DROP TRIGGER IF EXISTS gui_attributes_updated_at ON gui_attributes;
CREATE TRIGGER gui_attributes_updated_at
    BEFORE UPDATE ON gui_attributes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();


-- ----------------------------------------------------------------
-- design_decisions: 設計根拠（属性に付く）
--   determine_type は、紐づく属性の attribute_type に対応する判断型に限る（トリガーで検査）。
--   中身は最初はコメント（テキスト）だけ。
--   1 つの属性に複数の根拠が付けられる（1 対 1 にするかは未決のため一意制約は付けない）。
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS design_decisions (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    attribute_id   UUID NOT NULL REFERENCES gui_attributes(id) ON DELETE CASCADE,
    determine_type TEXT NOT NULL REFERENCES design_decision_types(code),
    comment        TEXT NOT NULL DEFAULT '',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE design_decisions DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS design_decisions_attribute_id_idx ON design_decisions(attribute_id);

DROP TRIGGER IF EXISTS design_decisions_updated_at ON design_decisions;
CREATE TRIGGER design_decisions_updated_at
    BEFORE UPDATE ON design_decisions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();


-- ----------------------------------------------------------------
-- 不変条件の検査（違反したら SQLSTATE 'DR003' = domain_violation）
--   フロントの validateAttribute / canAttachDecision
--   （frontend/src/domain/designDecision/services/invariants.ts）と同じ規則。
--   値の細かい形（範囲・キー名など）はフロントで検査し、DB は JSON の種類だけを見る。
-- ----------------------------------------------------------------
CREATE OR REPLACE FUNCTION check_gui_attribute()
RETURNS TRIGGER AS $$
DECLARE
    t          attribute_types%ROWTYPE;
    n          layer_nodes%ROWTYPE;
    v_artifact UUID;
BEGIN
    IF num_nonnulls(NEW.node_id, NEW.link_id) <> 1 THEN
        RETURN NEW;  -- 持ち主が 0 / 2 つのときは gui_attributes_owner_check がエラーにする
    END IF;

    SELECT * INTO t FROM attribute_types WHERE code = NEW.attribute_type;
    IF NOT FOUND THEN
        RETURN NEW;  -- 存在しない attribute_type は外部キー制約がエラーにする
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
            FROM prototype_interactions pi JOIN layer_nodes ln ON ln.id = pi.source_layer_node_id
            WHERE pi.id = NEW.link_id;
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
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS gui_attributes_check ON gui_attributes;
CREATE TRIGGER gui_attributes_check
    BEFORE INSERT OR UPDATE ON gui_attributes
    FOR EACH ROW EXECUTE FUNCTION check_gui_attribute();


CREATE OR REPLACE FUNCTION check_design_decision()
RETURNS TRIGGER AS $$
DECLARE
    v_attribute_type TEXT;
BEGIN
    SELECT attribute_type INTO v_attribute_type FROM gui_attributes WHERE id = NEW.attribute_id;
    IF v_attribute_type IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM attribute_type_decision_types
        WHERE attribute_type = v_attribute_type AND determine_type = NEW.determine_type
    ) THEN
        RAISE EXCEPTION '判断型「%」は属性「%」には付けられません', NEW.determine_type, v_attribute_type
            USING ERRCODE = 'DR003';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS design_decisions_check ON design_decisions;
CREATE TRIGGER design_decisions_check
    BEFORE INSERT OR UPDATE ON design_decisions
    FOR EACH ROW EXECUTE FUNCTION check_design_decision();

COMMIT;
