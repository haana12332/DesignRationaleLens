-- ================================================================
-- DesignRationaleLens: クラス・デザイントークンの採用判断の記録欄を「画像・定義・採用理由」にそろえる
-- 000〜025 を実行済みの場合はこのファイルを追加で実行してください。
-- Supabase の SQL Editor、または psql で実行してください。何度実行しても同じ状態になります。
--
--   記録欄（payload のキー）:
--     images     … 画像（複数枚）
--     definition … 定義
--     comment    … 採用理由（新しく作った理由・流用した理由のどちらも。一覧の本文 content もこれ）
--
--   以前の欄の移し替え（class_adoption / design_token_adoption の行だけ）:
--     reuse（025 の途中の版で作った「流用」の欄）… 採用理由に足す（採用理由が空ならそのまま、あれば改行 2 つで後ろにつなぐ）
--     classGui（以前の「クラスの GUI」。画像 1 枚）… 画像の先頭に入れる
-- ================================================================

BEGIN;

-- 流用の欄を採用理由へ
UPDATE rationale_comments
SET payload = (payload - 'reuse') || jsonb_build_object(
        'comment',
        CASE
            WHEN COALESCE(btrim(payload->>'comment'), '') = '' THEN payload->>'reuse'
            ELSE (payload->>'comment') || E'\n\n' || (payload->>'reuse')
        END
    )
WHERE determine_type IN ('class_adoption', 'design_token_adoption')
  AND COALESCE(btrim(payload->>'reuse'), '') <> '';

-- 空の流用の欄は消すだけ
UPDATE rationale_comments
SET payload = payload - 'reuse'
WHERE determine_type IN ('class_adoption', 'design_token_adoption')
  AND payload ? 'reuse';

-- クラスの GUI（画像 1 枚）を画像の先頭へ
UPDATE rationale_comments
SET payload = (payload - 'classGui') || jsonb_build_object(
        'images',
        jsonb_build_array(payload->'classGui')
            || CASE WHEN jsonb_typeof(payload->'images') = 'array' THEN payload->'images' ELSE '[]'::jsonb END
    )
WHERE determine_type IN ('class_adoption', 'design_token_adoption')
  AND jsonb_typeof(payload->'classGui') = 'object'
  AND COALESCE(payload->'classGui'->>'dataUrl', '') <> '';

-- 空のクラスの GUI は消すだけ
UPDATE rationale_comments
SET payload = payload - 'classGui'
WHERE determine_type IN ('class_adoption', 'design_token_adoption')
  AND payload ? 'classGui';

-- 一覧の本文（content）を採用理由に合わせる
UPDATE rationale_comments
SET content = COALESCE(payload->>'comment', '')
WHERE determine_type IN ('class_adoption', 'design_token_adoption')
  AND content IS DISTINCT FROM COALESCE(payload->>'comment', '');

COMMIT;
