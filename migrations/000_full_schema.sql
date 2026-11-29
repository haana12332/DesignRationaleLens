-- DesignRationaleLens: 完全スキーマ（初回セットアップ用）
-- Supabase の SQL Editor で実行してください。
-- 既存テーブルがある場合は 001〜020 を順に実行してください。
-- ================================================================

-- ----------------------------------------------------------------
-- 共通: updated_at 自動更新トリガー関数
-- ----------------------------------------------------------------
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;


-- ----------------------------------------------------------------
-- projects: プロジェクト（検証セッションの単位）
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS projects (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    name        TEXT        NOT NULL,
    -- 設計根拠の表示方法（structure: 構造ベース / timeline: 時系列ベース）。作成時に決め、あとから変えない
    rationale_view TEXT     NOT NULL DEFAULT 'structure'
                            CONSTRAINT projects_rationale_view_check CHECK (rationale_view IN ('structure', 'timeline')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 既存の projects（012 より前に作ったもの）に列を足す
ALTER TABLE projects ADD COLUMN IF NOT EXISTS rationale_view TEXT NOT NULL DEFAULT 'structure';
ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_rationale_view_check;
ALTER TABLE projects ADD CONSTRAINT projects_rationale_view_check CHECK (rationale_view IN ('structure', 'timeline'));

DROP TRIGGER IF EXISTS projects_updated_at ON projects;
CREATE TRIGGER projects_updated_at
    BEFORE UPDATE ON projects
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();


-- ----------------------------------------------------------------
-- gui_artifacts: SVG インポートの単位
--   1回のファイル選択 = 1レコード。
--   キャンバス上の位置と所属プロジェクトを持つ。
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS gui_artifacts (
    id          UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id  UUID             REFERENCES projects(id) ON DELETE CASCADE,
    name        TEXT             NOT NULL,       -- P_ ページ名（例: P_ProductDetail）
    raw_svg     TEXT             NOT NULL,       -- インポート時のオリジナル SVG 文字列
    canvas_x    DOUBLE PRECISION NOT NULL DEFAULT 0,
    canvas_y    DOUBLE PRECISION NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ      NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS gui_artifacts_project_id_idx ON gui_artifacts(project_id);


-- ----------------------------------------------------------------
-- layer_nodes: Atomic Design の層ノード
--   parseLayerTree の出力を 1 行 1 ノードで保存する。
--   id はフロントエンドで生成した UUID をそのまま使うため DEFAULT なし。
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS layer_nodes (
    id               UUID PRIMARY KEY,           -- フロントで crypto.randomUUID() した値
    gui_artifact_id  UUID NOT NULL REFERENCES gui_artifacts(id) ON DELETE CASCADE,
    figma_id         TEXT NOT NULL,              -- SVG の id 属性（例: O_Header）
    layer            TEXT NOT NULL
        CHECK (layer IN ('page', 'template', 'organism', 'molecule', 'atom')),
    parent_id        UUID REFERENCES layer_nodes(id),
    "order"          INT  NOT NULL DEFAULT 0,    -- 同じ親の中での順番（0始まり）
    absorbed_ids     TEXT[] NOT NULL DEFAULT '{}', -- 接頭辞なし子孫の id 一覧
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS layer_nodes_gui_artifact_id_idx ON layer_nodes(gui_artifact_id);
CREATE INDEX IF NOT EXISTS layer_nodes_parent_id_idx       ON layer_nodes(parent_id);


-- ----------------------------------------------------------------
-- rationale_comments: 設計根拠コメント
--   1 つの layer_node に複数のコメントが付く。
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS rationale_comments (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    layer_node_id  UUID NOT NULL REFERENCES layer_nodes(id) ON DELETE CASCADE,
    content        TEXT NOT NULL,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS rationale_comments_layer_node_id_idx ON rationale_comments(layer_node_id);

DROP TRIGGER IF EXISTS rationale_comments_updated_at ON rationale_comments;
CREATE TRIGGER rationale_comments_updated_at
    BEFORE UPDATE ON rationale_comments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();


-- ----------------------------------------------------------------
-- prototype_page_settings: ページ（gui_artifact）ごとのプレビュー設定
--   viewport_*: プレビュー時の表示枠の大きさ。NULL ならページ全体の大きさ
--   scroll_direction: 表示枠からはみ出した部分をどの方向にスクロールできるか
--   fixed_layer_node_ids: スクロールしても位置が固定されるレイヤー（ヘッダーなど）
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS prototype_page_settings (
    gui_artifact_id      UUID PRIMARY KEY REFERENCES gui_artifacts(id) ON DELETE CASCADE,
    project_id           UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    viewport_width       DOUBLE PRECISION,
    viewport_height      DOUBLE PRECISION,
    scroll_direction     TEXT NOT NULL DEFAULT 'vertical'
        CHECK (scroll_direction IN ('none', 'vertical', 'horizontal', 'both')),
    fixed_layer_node_ids UUID[] NOT NULL DEFAULT '{}',
    -- それだけでスクロールするコンポーネント [{ layerNodeId, direction: vertical | horizontal | both }]
    scroll_layers        JSONB NOT NULL DEFAULT '[]'
        CONSTRAINT prototype_page_settings_scroll_layers_check CHECK (jsonb_typeof(scroll_layers) = 'array'),
    -- 表示枠の端に来たら止まるレイヤー [{ layerNodeId, edge: top | bottom, keepAfterStuck }]
    sticky_layers        JSONB NOT NULL DEFAULT '[]'
        CONSTRAINT prototype_page_settings_sticky_layers_check CHECK (jsonb_typeof(sticky_layers) = 'array'),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS prototype_page_settings_project_id_idx ON prototype_page_settings(project_id);

-- 既存の prototype_page_settings（013 より前に作ったもの）に列を足す
ALTER TABLE prototype_page_settings ADD COLUMN IF NOT EXISTS scroll_layers JSONB NOT NULL DEFAULT '[]';
ALTER TABLE prototype_page_settings DROP CONSTRAINT IF EXISTS prototype_page_settings_scroll_layers_check;
ALTER TABLE prototype_page_settings ADD CONSTRAINT prototype_page_settings_scroll_layers_check CHECK (jsonb_typeof(scroll_layers) = 'array');
-- 021 より前に作ったものに列を足す
ALTER TABLE prototype_page_settings ADD COLUMN IF NOT EXISTS sticky_layers JSONB NOT NULL DEFAULT '[]';
ALTER TABLE prototype_page_settings DROP CONSTRAINT IF EXISTS prototype_page_settings_sticky_layers_check;
ALTER TABLE prototype_page_settings ADD CONSTRAINT prototype_page_settings_sticky_layers_check CHECK (jsonb_typeof(sticky_layers) = 'array');

DROP TRIGGER IF EXISTS prototype_page_settings_updated_at ON prototype_page_settings;
CREATE TRIGGER prototype_page_settings_updated_at
    BEFORE UPDATE ON prototype_page_settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();


-- ----------------------------------------------------------------
-- screen_transitions: 画面遷移（レイヤーをクリックしたときの動作）（011 で prototype_interactions から改名）
--   1 レイヤーにつき 1 つ（source_layer_node_id が一意）。同じレイヤーにオーバレイ（overlays）は付けない
--   action:
--     navigate  … destination_artifact_id のページへ移動
--     back      … 直前のページへ戻る
--     scroll_to … 同じページ内の destination_layer_node_id までスクロール
--   animation: ページ切り替えのアニメーション
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS screen_transitions (
    id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id                UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    source_layer_node_id      UUID NOT NULL REFERENCES layer_nodes(id) ON DELETE CASCADE,
    trigger                   TEXT NOT NULL DEFAULT 'click'
        CONSTRAINT screen_transitions_trigger_check CHECK (trigger IN ('click')),
    action                    TEXT NOT NULL
        CONSTRAINT screen_transitions_action_check CHECK (action IN ('navigate', 'back', 'scroll_to')),
    destination_artifact_id   UUID REFERENCES gui_artifacts(id) ON DELETE CASCADE,
    destination_layer_node_id UUID REFERENCES layer_nodes(id) ON DELETE CASCADE,
    animation                 TEXT NOT NULL DEFAULT 'instant'
        CONSTRAINT screen_transitions_animation_check CHECK (animation IN ('instant', 'dissolve', 'slide_left', 'slide_right')),
    created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT screen_transitions_source_layer_node_id_key UNIQUE (source_layer_node_id)
);

CREATE INDEX IF NOT EXISTS screen_transitions_project_id_idx ON screen_transitions(project_id);

DROP TRIGGER IF EXISTS screen_transitions_updated_at ON screen_transitions;
CREATE TRIGGER screen_transitions_updated_at
    BEFORE UPDATE ON screen_transitions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();


-- ----------------------------------------------------------------
-- overlays: オーバレイ設計（011）
--   元の画面を残したまま、上に一時的なレイヤー（ErrorToast・ポップアップ・メニューなど）を重ねるもの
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
    CONSTRAINT overlays_source_check CHECK (trigger_type = 'system_event' OR source_layer_node_id IS NOT NULL),
    CONSTRAINT overlays_not_self CHECK (screen_artifact_id <> overlay_artifact_id)
);

CREATE INDEX IF NOT EXISTS overlays_project_id_idx ON overlays(project_id);
CREATE UNIQUE INDEX IF NOT EXISTS overlays_source_layer_node_id_key
    ON overlays(source_layer_node_id) WHERE source_layer_node_id IS NOT NULL;

DROP TRIGGER IF EXISTS overlays_updated_at ON overlays;
CREATE TRIGGER overlays_updated_at
    BEFORE UPDATE ON overlays
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();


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
--   1 つの属性に複数の判断型が付くこともできる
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
    -- 9 種（027）。出典: スプレッドシート「[重要]設計時の判断型一覧」
    ('object_creation', 1, 'オブジェクトの作成',
     'オブジェクトや状態遷移リンクを作る理由を決める判断',
     'このオブジェクト（状態遷移リンク）の作成理由は？'),
    ('object_scope', 2, 'オブジェクトの担当範囲',
     'オブジェクトがやること・やらないことと、その範囲にした理由を決める判断',
     'このオブジェクトの担当範囲は？ その範囲にした理由は？'),
    ('token_class_design', 3, 'トークン・クラスの設計判断',
     '既存のクラスやデザイントークンを、その目的のまま流用するか、新しく作るかを決める判断',
     'このクラス（デザイントークン）の作成理由は？ 採用理由は？'),
    ('static_property', 4, '静的プロパティの調整判断',
     '寸法・座標・余白・色・タイポグラフィーなど、オブジェクトの静的な見た目を決める判断',
     '寸法・座標・余白・塗・線・タイポグラフィーの調整理由は？ なぜこのデバイスを前提にしているのか？'),
    ('dynamic_property', 5, '動的プロパティの調整判断',
     'スクロール時の挙動やレスポンシブ対応など、オブジェクトの動的な振る舞いを決める判断',
     'スクロール時にこの挙動を選んだ理由は？ 枠が広がると中はどうなるのか？'),
    ('arrangement', 6, 'オブジェクトの配置(順序・間隔)の判断',
     'オブジェクトの中にある複数のオブジェクトの並び順と間隔を決める判断',
     '配置順序の理由は？ 間隔幅の理由は？'),
    ('state_design', 7, '状態設計',
     '状態を作る理由と、その状態が起きる条件を決める判断',
     'その状態の作成理由は？ この状態はいつ現れるのか？'),
    ('data_input', 8, 'データ入力の設計判断',
     '入力欄の仕様・選択の制約・検証ルールを決める判断',
     '何をどう入力すればいいのか？ なぜその制限なのか？'),
    ('state_transition', 9, '状態遷移の設計判断',
     '操作によって起きる遷移先・アニメーション・遷移先の初期状態・戻ったときの状態・渡す値など、状態遷移の振る舞いすべてを決める判断',
     'なぜその遷移の方法なのか？ この操作は他のどこに影響するのか？ 戻ってきたとき、どの状態が残っているのか？')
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
    ('variant', 37, 'バリアント（状態）とその発生条件', '未定', NULL,
     ARRAY['node'], NULL, ARRAY['organism', 'molecule', 'atom'], false),
    ('input_format', 38, '入力フィールドの仕様', '未定', NULL,
     ARRAY['node'], NULL, ARRAY['molecule', 'atom'], false),
    ('selection_rule', 39, '選択の制約', '未定', NULL,
     ARRAY['node'], NULL, ARRAY['molecule', 'atom'], false),
    ('validation_rule', 40, '検証ルール', '未定', NULL,
     ARRAY['node'], NULL, ARRAY['molecule', 'atom'], false),
    ('target_device', 41, '想定する対象デバイス（ページの画面サイズ。静的プロパティの調整判断）', '未定', NULL,
     ARRAY['node'], NULL, ARRAY['page'], false),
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
    ('composition', 'object_scope'),
    ('purpose', 'object_creation'),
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
    ('class_or_token', 'token_class_design'),
    ('variant', 'state_design'),
    ('input_format', 'data_input'),
    ('selection_rule', 'data_input'),
    ('validation_rule', 'data_input'),
    ('target_device', 'static_property')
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
    link_id         UUID REFERENCES screen_transitions(id) ON DELETE CASCADE,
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


-- ----------------------------------------------------------------
-- requirements: 要件定義書（プロジェクトごとに複数）
--   description は Markdown 形式の本文
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS requirements (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id  UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    title       TEXT NOT NULL CHECK (btrim(title) <> ''),
    description TEXT NOT NULL DEFAULT '',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE requirements DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS requirements_project_id_idx ON requirements(project_id);

DROP TRIGGER IF EXISTS requirements_updated_at ON requirements;
CREATE TRIGGER requirements_updated_at
    BEFORE UPDATE ON requirements
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();


-- ----------------------------------------------------------------
-- attribute: GUI の属性（007）。1 属性 = 1 行（EAV）
--   source は、この属性に影響を与えている別の属性
-- ----------------------------------------------------------------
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


-- ----------------------------------------------------------------
-- rationale_comments の付け先を 4 種類に広げる（008・011）
--   gui_attributes / screen_transitions / overlays より後で作る必要があるので、ここで変更する。
--   layer_node_id / attribute_id / screen_transition_id / overlay_id のうち、ちょうど 1 つだけが NOT NULL。
-- ----------------------------------------------------------------
-- ノード以外に付くコメントでは layer_node_id が NULL になる
ALTER TABLE rationale_comments ALTER COLUMN layer_node_id DROP NOT NULL;

ALTER TABLE rationale_comments
    ADD COLUMN IF NOT EXISTS attribute_id         UUID,
    ADD COLUMN IF NOT EXISTS screen_transition_id UUID,
    ADD COLUMN IF NOT EXISTS overlay_id           UUID;

-- 外部キー（付け先が消えたらコメントも消す）
ALTER TABLE rationale_comments
    DROP CONSTRAINT IF EXISTS rationale_comments_layer_node_id_fkey,
    DROP CONSTRAINT IF EXISTS rationale_comments_attribute_id_fkey,
    DROP CONSTRAINT IF EXISTS rationale_comments_screen_transition_id_fkey,
    DROP CONSTRAINT IF EXISTS rationale_comments_overlay_id_fkey,
    DROP CONSTRAINT IF EXISTS rationale_comments_exclusive_fk;

ALTER TABLE rationale_comments
    ADD CONSTRAINT rationale_comments_layer_node_id_fkey
        FOREIGN KEY (layer_node_id) REFERENCES layer_nodes(id) ON DELETE CASCADE,
    ADD CONSTRAINT rationale_comments_attribute_id_fkey
        FOREIGN KEY (attribute_id) REFERENCES attribute(id) ON DELETE CASCADE,
    ADD CONSTRAINT rationale_comments_screen_transition_id_fkey
        FOREIGN KEY (screen_transition_id) REFERENCES screen_transitions(id) ON DELETE CASCADE,
    ADD CONSTRAINT rationale_comments_overlay_id_fkey
        FOREIGN KEY (overlay_id) REFERENCES overlays(id) ON DELETE CASCADE,
    -- 4 つの FK のうち、必ず 1 つだけが NOT NULL
    ADD CONSTRAINT rationale_comments_exclusive_fk
        CHECK (num_nonnulls(layer_node_id, attribute_id, screen_transition_id, overlay_id) = 1);

CREATE INDEX IF NOT EXISTS rationale_comments_layer_node_id_idx
    ON rationale_comments(layer_node_id);
CREATE INDEX IF NOT EXISTS rationale_comments_attribute_id_idx
    ON rationale_comments(attribute_id);
CREATE INDEX IF NOT EXISTS rationale_comments_screen_transition_id_idx
    ON rationale_comments(screen_transition_id);
CREATE INDEX IF NOT EXISTS rationale_comments_overlay_id_idx
    ON rationale_comments(overlay_id);


-- ----------------------------------------------------------------
-- rationale_comments に設計時の判断型と記録内容を持たせる（009）
-- ----------------------------------------------------------------
ALTER TABLE rationale_comments
    ADD COLUMN IF NOT EXISTS determine_type TEXT,
    ADD COLUMN IF NOT EXISTS payload        JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE rationale_comments
    DROP CONSTRAINT IF EXISTS rationale_comments_determine_type_check,
    DROP CONSTRAINT IF EXISTS rationale_comments_payload_check;

ALTER TABLE rationale_comments
    ADD CONSTRAINT rationale_comments_determine_type_check CHECK (
        determine_type IS NULL OR determine_type IN (
            'object_creation', 'object_scope', 'token_class_design', 'static_property', 'dynamic_property',
            'arrangement', 'state_design', 'data_input', 'state_transition',
            'overlay'  -- オーバレイ設計の設計根拠（011。判断型 interaction の置き換え）
        )
    ),
    ADD CONSTRAINT rationale_comments_payload_check CHECK (jsonb_typeof(payload) = 'object');

CREATE INDEX IF NOT EXISTS rationale_comments_determine_type_idx ON rationale_comments(determine_type);


-- ----------------------------------------------------------------
-- RLS: 開発中は全テーブルを無効化
-- ----------------------------------------------------------------
ALTER TABLE projects           DISABLE ROW LEVEL SECURITY;
ALTER TABLE gui_artifacts      DISABLE ROW LEVEL SECURITY;
ALTER TABLE layer_nodes        DISABLE ROW LEVEL SECURITY;
ALTER TABLE rationale_comments DISABLE ROW LEVEL SECURITY;
ALTER TABLE prototype_page_settings DISABLE ROW LEVEL SECURITY;
ALTER TABLE screen_transitions      DISABLE ROW LEVEL SECURITY;
ALTER TABLE overlays                DISABLE ROW LEVEL SECURITY;


-- ----------------------------------------------------------------
-- operation_content: 操作内容（014）。時系列ビュー用
-- ----------------------------------------------------------------
ALTER TABLE rationale_comments
  ADD COLUMN IF NOT EXISTS operation_content TEXT;


-- ----------------------------------------------------------------
-- project_id: プロジェクトへの直接紐づけ（015）。一括インポート用
-- ----------------------------------------------------------------
ALTER TABLE rationale_comments
  ADD COLUMN IF NOT EXISTS project_id UUID
    REFERENCES projects(id) ON DELETE CASCADE;

ALTER TABLE rationale_comments
  DROP CONSTRAINT IF EXISTS rationale_comments_exclusive_fk,
  DROP CONSTRAINT IF EXISTS rationale_comments_max_one_fk,
  DROP CONSTRAINT IF EXISTS rationale_comments_anchor_required;

-- 4FKは0個か1個まで（2個以上は禁止）
ALTER TABLE rationale_comments
  ADD CONSTRAINT rationale_comments_max_one_fk CHECK (
    num_nonnulls(layer_node_id, attribute_id, screen_transition_id, overlay_id) <= 1
  );

-- project_id OR 既存FK のいずれかが必須
ALTER TABLE rationale_comments
  ADD CONSTRAINT rationale_comments_anchor_required CHECK (
    project_id IS NOT NULL
    OR num_nonnulls(layer_node_id, attribute_id, screen_transition_id, overlay_id) = 1
  );

CREATE INDEX IF NOT EXISTS rationale_comments_project_id_idx
  ON public.rationale_comments USING btree (project_id);

-- ----------------------------------------------------------------
-- 被験者実験の操作ログ（016）
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS experiment_sessions (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    participant_id TEXT NOT NULL,
    project_id     UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    rationale_view TEXT NOT NULL,
    task_set_id    TEXT NOT NULL,
    user_agent     TEXT,
    viewport_w     INTEGER,
    viewport_h     INTEGER,
    started_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at    TIMESTAMPTZ,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT experiment_sessions_view_check CHECK (rationale_view IN ('structure', 'timeline'))
);

CREATE TABLE IF NOT EXISTS question_attempts (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id         UUID NOT NULL REFERENCES experiment_sessions(id) ON DELETE CASCADE,
    task_id            TEXT NOT NULL,
    question_id        TEXT NOT NULL,
    question_index     INTEGER NOT NULL,
    started_at         TIMESTAMPTZ NOT NULL,
    submitted_at       TIMESTAMPTZ NOT NULL,
    duration_ms        INTEGER NOT NULL,
    answer             TEXT NOT NULL DEFAULT '',
    -- スクロール操作の回数（同じ領域で 300ms 未満の間隔で続いた scroll イベントを 1 回とする）
    scroll_count       INTEGER NOT NULL DEFAULT 0,
    -- scroll イベントの生の回数
    scroll_event_count INTEGER NOT NULL DEFAULT 0,
    -- スクロール移動量の絶対値の合計（px）
    scroll_distance    DOUBLE PRECISION NOT NULL DEFAULT 0,
    pan_count          INTEGER NOT NULL DEFAULT 0,
    zoom_count         INTEGER NOT NULL DEFAULT 0,
    click_count        INTEGER NOT NULL DEFAULT 0,
    select_count       INTEGER NOT NULL DEFAULT 0,
    -- 領域ごとの内訳 { "<region>": { scroll, scrollEvents, scrollDistance, pan, zoom, click } }
    metrics_by_region  JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT question_attempts_session_question_key UNIQUE (session_id, question_id)
);

CREATE TABLE IF NOT EXISTS operation_events (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    attempt_id  UUID NOT NULL REFERENCES question_attempts(id) ON DELETE CASCADE,
    session_id  UUID NOT NULL REFERENCES experiment_sessions(id) ON DELETE CASCADE,
    seq         INTEGER NOT NULL,
    -- scroll / pan / zoom / click / select / drawer_open / drawer_close / rationale_toggle / page_reload
    type        TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL,
    -- その質問の開始からの経過ミリ秒
    elapsed_ms  INTEGER NOT NULL,
    region      TEXT,
    target      JSONB,
    detail      JSONB,
    CONSTRAINT operation_events_attempt_seq_key UNIQUE (attempt_id, seq)
);

ALTER TABLE experiment_sessions DISABLE ROW LEVEL SECURITY;
ALTER TABLE question_attempts   DISABLE ROW LEVEL SECURITY;
ALTER TABLE operation_events    DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS experiment_sessions_project_id_idx ON experiment_sessions(project_id);
CREATE INDEX IF NOT EXISTS question_attempts_session_id_idx   ON question_attempts(session_id);
CREATE INDEX IF NOT EXISTS operation_events_attempt_id_idx    ON operation_events(attempt_id);
CREATE INDEX IF NOT EXISTS operation_events_session_id_idx    ON operation_events(session_id);

-- ----------------------------------------------------------------
-- 被験者の属性・プロジェクト名・質問文（017）
-- ----------------------------------------------------------------
ALTER TABLE experiment_sessions ADD COLUMN IF NOT EXISTS project_name               TEXT;
ALTER TABLE experiment_sessions ADD COLUMN IF NOT EXISTS affiliation                TEXT;
ALTER TABLE experiment_sessions ADD COLUMN IF NOT EXISTS grade                      TEXT;
ALTER TABLE experiment_sessions ADD COLUMN IF NOT EXISTS has_design_work_experience BOOLEAN;
ALTER TABLE experiment_sessions ADD COLUMN IF NOT EXISTS ui_design_years            NUMERIC(4, 1);

ALTER TABLE experiment_sessions DROP CONSTRAINT IF EXISTS experiment_sessions_ui_design_years_check;
ALTER TABLE experiment_sessions ADD CONSTRAINT experiment_sessions_ui_design_years_check
    CHECK (ui_design_years IS NULL OR ui_design_years >= 0);

ALTER TABLE question_attempts ADD COLUMN IF NOT EXISTS question_text TEXT NOT NULL DEFAULT '';

-- ----------------------------------------------------------------
-- 課題の正解（模範解答）（018）
-- ----------------------------------------------------------------
ALTER TABLE question_attempts ADD COLUMN IF NOT EXISTS expected_answer TEXT NOT NULL DEFAULT '';

-- ----------------------------------------------------------------
-- 質問ごとの自信度（022）。1〜5、それより前の回答は NULL
-- ----------------------------------------------------------------
ALTER TABLE question_attempts ADD COLUMN IF NOT EXISTS confidence SMALLINT;
ALTER TABLE question_attempts DROP CONSTRAINT IF EXISTS question_attempts_confidence_check;
ALTER TABLE question_attempts ADD CONSTRAINT question_attempts_confidence_check
    CHECK (confidence IS NULL OR confidence BETWEEN 1 AND 5);

-- ----------------------------------------------------------------
-- 1 問ごとの「迷い」の指標（022）（operation_events から計算するビュー。表は増やさない）
--   long_pauses … 操作のない時間が 10 秒以上続いた回数（課題ドロワーを開いていた間＝質問を読む・回答を書く時間は除く）
--   reversals   … スクロール・パンの向きが逆になった回数（行ったり来たり）。同じ領域の続けた操作どうしで比べる
--   revisits    … 一度見たものをもう一度見た回数（同じレイヤーの選び直し・同じ時系列カードのクリック）
--   hesitation  … 上の 3 つと探索時間を、同じ質問に答えた人の中での順位（0〜1）にして平均したもの。1 に近いほど迷った
-- ----------------------------------------------------------------
CREATE OR REPLACE VIEW attempt_hesitation AS
WITH ev AS (
    SELECT e.attempt_id, e.seq, e.type, e.region, e.elapsed_ms, e.detail, e.target,
           LAG(e.elapsed_ms) OVER (PARTITION BY e.attempt_id ORDER BY e.seq) AS prev_ms,
           LAG(e.type)       OVER (PARTITION BY e.attempt_id ORDER BY e.seq) AS prev_type
    FROM operation_events e
),
pauses AS (
    SELECT attempt_id,
           COUNT(*) FILTER (WHERE prev_ms IS NOT NULL AND elapsed_ms - prev_ms >= 10000 AND prev_type <> 'drawer_open') AS long_pauses
    FROM ev
    GROUP BY attempt_id
),
moves AS (
    -- 向き: 横に大きく動いたら ±1、縦なら ±2（逆向き = 符号だけ違う）
    SELECT attempt_id, region, seq,
           CASE
               WHEN ABS(COALESCE((detail->>'dx')::numeric, 0)) >= ABS(COALESCE((detail->>'dy')::numeric, 0))
                   THEN SIGN(COALESCE((detail->>'dx')::numeric, 0))
               ELSE 2 * SIGN(COALESCE((detail->>'dy')::numeric, 0))
           END AS dir
    FROM ev
    WHERE type IN ('scroll', 'pan')
),
reversals AS (
    SELECT attempt_id, COUNT(*) FILTER (WHERE dir <> 0 AND dir = -prev_dir) AS reversals
    FROM (
        SELECT attempt_id, dir, LAG(dir) OVER (PARTITION BY attempt_id, region ORDER BY seq) AS prev_dir
        FROM moves
    ) m
    GROUP BY attempt_id
),
revisits AS (
    SELECT attempt_id, COUNT(*) - COUNT(DISTINCT seen) AS revisits
    FROM (
        SELECT attempt_id,
               CASE
                   WHEN type = 'select' THEN 'layer:' || (target->>'layerNodeId')
                   ELSE target->>'logId'
               END AS seen
        FROM ev
        WHERE (type = 'select' AND target->>'layerNodeId' IS NOT NULL)
           OR (type = 'click' AND target->>'logId' LIKE 'timeline-card:%')
    ) v
    GROUP BY attempt_id
),
per_attempt AS (
    SELECT a.id AS attempt_id, a.session_id, s.participant_id, s.rationale_view, s.task_set_id,
           a.question_index, a.question_id, a.question_text, a.answer, a.confidence,
           ROUND(a.duration_ms / 1000.0, 1) AS sec,
           COALESCE(p.long_pauses, 0)      AS long_pauses,
           COALESCE(r.reversals, 0)        AS reversals,
           COALESCE(v.revisits, 0)         AS revisits
    FROM question_attempts a
    JOIN experiment_sessions s ON s.id = a.session_id
    LEFT JOIN pauses    p ON p.attempt_id = a.id
    LEFT JOIN reversals r ON r.attempt_id = a.id
    LEFT JOIN revisits  v ON v.attempt_id = a.id
)
SELECT *,
       ROUND(((
           PERCENT_RANK() OVER (PARTITION BY question_id ORDER BY sec)
         + PERCENT_RANK() OVER (PARTITION BY question_id ORDER BY long_pauses)
         + PERCENT_RANK() OVER (PARTITION BY question_id ORDER BY reversals)
         + PERCENT_RANK() OVER (PARTITION BY question_id ORDER BY revisits)
       ) / 4)::numeric, 2) AS hesitation
FROM per_attempt;

-- ----------------------------------------------------------------
-- 要件定義書の画像（019）
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS requirement_images (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id  UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    file_name   TEXT NOT NULL DEFAULT '',
    mime_type   TEXT NOT NULL,
    data        TEXT NOT NULL,
    byte_size   INTEGER NOT NULL,
    width       INTEGER,
    height      INTEGER,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- SVG はスクリプトを含められるので受け付けない
    CONSTRAINT requirement_images_mime_check CHECK (mime_type IN ('image/png', 'image/jpeg', 'image/webp', 'image/gif')),
    CONSTRAINT requirement_images_size_check CHECK (byte_size > 0)
);

ALTER TABLE requirement_images DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS requirement_images_project_id_idx ON requirement_images(project_id);

-- ----------------------------------------------------------------
-- メジャー機能の削除（020）。以前のスキーマで作った measurements 表を消す
-- ----------------------------------------------------------------
DROP TABLE IF EXISTS measurements;

-- ----------------------------------------------------------------
-- 状態グループ（023）。同じコンポーネントの別の状態（別ページのノード）をまとめる
-- ----------------------------------------------------------------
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

-- ----------------------------------------------------------------
-- 状態そのものに付く設計根拠（024）
-- ----------------------------------------------------------------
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

-- ----------------------------------------------------------------
-- オーバレイの表示場所（028）
-- ----------------------------------------------------------------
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
