-- ================================================================
-- DesignRationaleLens: 質問ごとの自信度（被験者実験）
-- 000〜021 を実行済みの場合はこのファイルを追加で実行してください。
-- Supabase の SQL Editor、または psql で実行してください。何度実行しても同じ状態になります。
--
--   question_attempts.confidence : 被験者がその回答にどれだけ自信があるか（5 段階、回答と一緒に入力）
--     1 = まったく自信がない / 2 = あまり自信がない / 3 = どちらともいえない / 4 = やや自信がある / 5 = とても自信がある
--     操作ログの「迷い」（長い停止・行ったり来たり・同じレイヤーの選び直し）と照らし合わせ、
--     迷わずに着いたのに自信が低い、などのずれを見つけるのに使う（EXPERIMENT_DATA.md の 5 章）。
--     この列ができる前の回答は NULL。
-- ================================================================

BEGIN;

ALTER TABLE question_attempts ADD COLUMN IF NOT EXISTS confidence SMALLINT;

ALTER TABLE question_attempts DROP CONSTRAINT IF EXISTS question_attempts_confidence_check;
ALTER TABLE question_attempts ADD CONSTRAINT question_attempts_confidence_check
    CHECK (confidence IS NULL OR confidence BETWEEN 1 AND 5);

-- ----------------------------------------------------------------
-- 1 問ごとの「迷い」の指標（operation_events から計算するビュー。表は増やさない）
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

COMMIT;
