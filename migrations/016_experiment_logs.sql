-- DesignRationaleLens: 被験者実験の操作ログ
-- 000〜015 を実行済みの場合はこのファイルを追加で実行してください。
-- Supabase の SQL Editor、または psql で実行してください。何度実行しても同じ状態になります。
--
--   projects ── experiment_sessions ── question_attempts ── operation_events
--     experiment_sessions : 被験者 1 人が 1 つの表示方法で課題セットを解いた 1 回分
--     question_attempts   : 1 問分の計測（前の質問の送信 〜 この質問の送信）と回答、集計値
--     operation_events    : 1 問分の生イベント列（スクロール・パン・ズーム・クリック・選択…）
--   課題・質問の文面はフロントエンドの設定ファイル（domain/experiment/taskSets.ts）にあり、
--   ここには task_id / question_id だけを保存する。

BEGIN;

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

COMMIT;
