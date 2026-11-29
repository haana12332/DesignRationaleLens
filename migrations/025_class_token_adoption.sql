-- ================================================================
-- DesignRationaleLens: 判断型 #7・#8 を「クラス／デザイントークン」で分け直す
-- 000〜024 を実行済みの場合はこのファイルを追加で実行してください。
-- Supabase の SQL Editor、または psql で実行してください。何度実行しても同じ状態になります。
--
--   以前:  #7 class_or_token_purpose（クラス・デザイントークンの目的の明示）
--          #8 class_or_token_reuse  （既存クラス・デザイントークンの使用判断）
--          … どちらもクラス（コンポーネント）とトークン（属性）の両方を扱っていた
--   以後:  #7 class_adoption        （クラスの採用判断）        … コンポーネントに付く
--          #8 design_token_adoption （デザイントークンの採用判断）… 属性（class_or_token）に付く
--          … どちらも記録するのは「画像・定義・採用理由」（026）
--
--   既存の設計根拠の付け替え（rationale_comments）:
--     付け先が属性（attribute_id がある）→ design_token_adoption、それ以外 → class_adoption
--     未紐づけ（project_id だけ）の行は payload.targetLayer = 'attribute' ならトークン
--     コメントは目的・流用どちらも採用理由（payload.comment）のまま
--
--   判断型のマスタ表（design_decision_types / attribute_type_decision_types）と design_decisions は
--   005 で作る表。005 を実行していない DB にはないので、あるときだけ書き換える。
-- ================================================================

BEGIN;

-- ----------------------------------------------------------------
-- 1. 判断型のマスタ（005 の表があるときだけ）
--    sort_order（表の #）は UNIQUE なので、以前の #7・#8 を一時的に空いている番号へよけてから入れる
-- ----------------------------------------------------------------
DO $$
BEGIN
    IF to_regclass('public.design_decision_types') IS NULL THEN
        RAISE NOTICE 'design_decision_types がないので、判断型のマスタは書き換えません（005 未実行）';
        RETURN;
    END IF;

    UPDATE design_decision_types SET sort_order = 1007 WHERE code = 'class_or_token_purpose';
    UPDATE design_decision_types SET sort_order = 1008 WHERE code = 'class_or_token_reuse';

    INSERT INTO design_decision_types (code, sort_order, name, definition, review_questions) VALUES
        ('class_adoption', 7, 'クラスの採用判断',
         'クラスを新たに定義してその目的と使用意図を明示するか、既存のクラスを流用するかを決定する判断',
         'このクラスは何のためにあるのか？ なぜ新しく作った（流用した）のか？'),
        ('design_token_adoption', 8, 'デザイントークンの採用判断',
         'デザイントークンを新たに定義してその目的と使用意図を明示するか、既存のデザイントークンを流用するかを決定する判断',
         'このトークンは何のためにあるのか？ なぜ新しく作った（流用した）のか？')
    ON CONFLICT (code) DO UPDATE SET
        sort_order = EXCLUDED.sort_order,
        name = EXCLUDED.name,
        definition = EXCLUDED.definition,
        review_questions = EXCLUDED.review_questions;

    IF to_regclass('public.attribute_type_decision_types') IS NOT NULL THEN
        INSERT INTO attribute_type_decision_types (attribute_type, determine_type) VALUES
            ('class_or_token', 'design_token_adoption')
        ON CONFLICT DO NOTHING;
    END IF;

    -- design_decisions（属性に付く設計根拠）は、属性に付くのでどれもデザイントークン
    IF to_regclass('public.design_decisions') IS NOT NULL THEN
        UPDATE design_decisions
        SET determine_type = 'design_token_adoption'
        WHERE determine_type IN ('class_or_token_purpose', 'class_or_token_reuse');
    END IF;

    -- 以前の判断型を消す
    IF to_regclass('public.attribute_type_decision_types') IS NOT NULL THEN
        DELETE FROM attribute_type_decision_types WHERE determine_type IN ('class_or_token_purpose', 'class_or_token_reuse');
    END IF;
    DELETE FROM design_decision_types WHERE code IN ('class_or_token_purpose', 'class_or_token_reuse');
END $$;

-- ----------------------------------------------------------------
-- 2. rationale_comments（設計根拠の本体）。判断型の CHECK を外してから行を付け替え、新しい CHECK を付ける
-- ----------------------------------------------------------------
ALTER TABLE rationale_comments DROP CONSTRAINT IF EXISTS rationale_comments_determine_type_check;

-- 以前の「目的」「流用」のコメントは、どちらも採用理由（comment）のまま使う（記録欄は 026 でそろえる）
UPDATE rationale_comments
SET determine_type = CASE
        WHEN attribute_id IS NOT NULL THEN 'design_token_adoption'
        WHEN layer_node_id IS NULL AND payload->>'targetLayer' = 'attribute' THEN 'design_token_adoption'
        ELSE 'class_adoption'
    END
WHERE determine_type IN ('class_or_token_purpose', 'class_or_token_reuse');

ALTER TABLE rationale_comments
    ADD CONSTRAINT rationale_comments_determine_type_check CHECK (
        determine_type IS NULL OR determine_type IN (
            'static_property', 'child_composition', 'object_purpose', 'dynamic_property',
            'state_transition', 'arrangement', 'class_adoption', 'design_token_adoption',
            'state', 'data_input', 'target_device',
            'overlay'  -- オーバレイ設計の設計根拠（011。判断型 interaction の置き換え）
        )
    );

COMMIT;
