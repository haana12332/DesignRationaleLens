-- ================================================================
-- DesignRationaleLens: 設計時の判断型を 9 種に作り直す
-- 000〜026 を実行済みの場合はこのファイルを追加で実行してください（023〜026 を実行していなくても動きます）。
-- Supabase の SQL Editor、または psql で実行してください。何度実行しても同じ状態になります。
--
-- 出典: スプレッドシート「[重要]設計時の判断型一覧」
--   https://docs.google.com/spreadsheets/d/1nf_LYeaLQ4VHhnI06rQJsM_OjLkkYOLUOFiqCPj9sW0
--
--   #  code                 名前
--   1  object_creation      オブジェクトの作成             ← object_purpose
--   2  object_scope         オブジェクトの担当範囲         ← child_composition
--   3  token_class_design   トークン・クラスの設計判断     ← class_adoption / design_token_adoption
--                                                         （/ class_or_token_purpose / class_or_token_reuse）
--   4  static_property      静的プロパティの調整判断       ← target_device（ページのプロパティ「想定デバイス」になる）
--   5  dynamic_property     動的プロパティの調整判断
--   6  arrangement          オブジェクトの配置(順序・間隔)の判断
--   7  state_design         状態設計                       ← state
--   8  data_input           データ入力の設計判断
--   9  state_transition     状態遷移の設計判断
--
--   以前の想定デバイスの設計根拠（ページに付いていた）は、そのページの属性 target_device に付け替える。
--     ヒートマップ（heatmap）の画像は画像（images）の先頭に、定義（definition）はコメントの後ろにつなぐ。
-- ================================================================

BEGIN;

-- ----------------------------------------------------------------
-- 1. rationale_comments（設計根拠の本体）
-- ----------------------------------------------------------------
ALTER TABLE rationale_comments DROP CONSTRAINT IF EXISTS rationale_comments_determine_type_check;

UPDATE rationale_comments SET determine_type = 'object_creation' WHERE determine_type = 'object_purpose';
UPDATE rationale_comments SET determine_type = 'object_scope' WHERE determine_type = 'child_composition';
UPDATE rationale_comments SET determine_type = 'state_design' WHERE determine_type = 'state';
UPDATE rationale_comments SET determine_type = 'token_class_design'
WHERE determine_type IN ('class_adoption', 'design_token_adoption', 'class_or_token_purpose', 'class_or_token_reuse');

-- 想定デバイス：ページの属性 target_device の行を用意する（同じノード・同じ種類は 1 行だけ）
INSERT INTO attribute (layer_node_id, attribute_type, value, source)
SELECT DISTINCT layer_node_id, 'target_device', NULL::jsonb, NULL::uuid
FROM rationale_comments
WHERE determine_type = 'target_device' AND layer_node_id IS NOT NULL
ON CONFLICT (layer_node_id, attribute_type) DO NOTHING;

-- 古い欄を移す（ヒートマップ → 画像の先頭、定義 → コメントの後ろ）。プロパティは想定デバイス
UPDATE rationale_comments
SET payload = (payload - 'heatmap' - 'definition') || jsonb_build_object(
        'images',
        (CASE
            WHEN jsonb_typeof(payload->'heatmap') = 'object' AND COALESCE(payload->'heatmap'->>'dataUrl', '') <> ''
                THEN jsonb_build_array(payload->'heatmap')
            ELSE '[]'::jsonb
        END)
        || (CASE WHEN jsonb_typeof(payload->'images') = 'array' THEN payload->'images' ELSE '[]'::jsonb END),
        'comment',
        CASE
            WHEN COALESCE(btrim(payload->>'definition'), '') = '' THEN COALESCE(payload->>'comment', '')
            WHEN COALESCE(btrim(payload->>'comment'), '') = '' THEN '定義: ' || (payload->>'definition')
            ELSE (payload->>'comment') || E'\n\n定義: ' || (payload->>'definition')
        END,
        'properties', jsonb_build_array('target_device')
    )
WHERE determine_type = 'target_device';

UPDATE rationale_comments rc
SET content = COALESCE(rc.payload->>'comment', ''),
    attribute_id = a.id,
    layer_node_id = NULL,
    determine_type = 'static_property'
FROM attribute a
WHERE rc.determine_type = 'target_device'
  AND rc.layer_node_id IS NOT NULL
  AND a.layer_node_id = rc.layer_node_id
  AND a.attribute_type = 'target_device';

-- どこにも付いていない（取り込んだだけの）想定デバイスの行は、判断型だけ替える
UPDATE rationale_comments
SET content = COALESCE(payload->>'comment', content),
    determine_type = 'static_property'
WHERE determine_type = 'target_device';

ALTER TABLE rationale_comments
    ADD CONSTRAINT rationale_comments_determine_type_check CHECK (
        determine_type IS NULL OR determine_type IN (
            'object_creation', 'object_scope', 'token_class_design', 'static_property', 'dynamic_property',
            'arrangement', 'state_design', 'data_input', 'state_transition',
            'overlay'  -- オーバレイ設計の設計根拠（011。判断型ではない独立した設計種別）
        )
    );

-- ----------------------------------------------------------------
-- 2. 判断型のマスタ（005 の表があるときだけ）
-- ----------------------------------------------------------------
DO $$
BEGIN
    IF to_regclass('public.design_decision_types') IS NULL THEN
        RAISE NOTICE 'design_decision_types がないので、判断型のマスタは書き換えません（005 未実行）';
        RETURN;
    END IF;

    -- sort_order（表の #）は UNIQUE なので、以前の行を 1000 番台へよけてから入れる
    UPDATE design_decision_types SET sort_order = sort_order + 1000 WHERE sort_order < 1000;

    INSERT INTO design_decision_types (code, sort_order, name, definition, review_questions) VALUES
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
        sort_order = EXCLUDED.sort_order,
        name = EXCLUDED.name,
        definition = EXCLUDED.definition,
        review_questions = EXCLUDED.review_questions;

    -- 属性との対応（属性の code は変えない）
    IF to_regclass('public.attribute_type_decision_types') IS NOT NULL THEN
        INSERT INTO attribute_type_decision_types (attribute_type, determine_type) VALUES
            ('purpose', 'object_creation'),
            ('composition', 'object_scope'),
            ('class_or_token', 'token_class_design'),
            ('variant', 'state_design'),
            ('target_device', 'static_property')
        ON CONFLICT DO NOTHING;
    END IF;

    -- design_decisions（属性に付く設計根拠）の付け替え
    IF to_regclass('public.design_decisions') IS NOT NULL THEN
        UPDATE design_decisions SET determine_type = 'object_creation' WHERE determine_type = 'object_purpose';
        UPDATE design_decisions SET determine_type = 'object_scope' WHERE determine_type = 'child_composition';
        UPDATE design_decisions SET determine_type = 'state_design' WHERE determine_type = 'state';
        UPDATE design_decisions SET determine_type = 'static_property' WHERE determine_type = 'target_device';
        UPDATE design_decisions SET determine_type = 'token_class_design'
        WHERE determine_type IN ('class_adoption', 'design_token_adoption', 'class_or_token_purpose', 'class_or_token_reuse');
    END IF;

    -- 以前の判断型を消す
    IF to_regclass('public.attribute_type_decision_types') IS NOT NULL THEN
        DELETE FROM attribute_type_decision_types
        WHERE determine_type IN ('object_purpose', 'child_composition', 'state', 'target_device',
                                 'class_adoption', 'design_token_adoption', 'class_or_token_purpose', 'class_or_token_reuse');
    END IF;
    DELETE FROM design_decision_types
    WHERE code IN ('object_purpose', 'child_composition', 'state', 'target_device',
                   'class_adoption', 'design_token_adoption', 'class_or_token_purpose', 'class_or_token_reuse');
END $$;

COMMIT;
