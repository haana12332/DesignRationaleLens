# 被験者実験データの取り出し方

構造ベースと時系列ベースのどちらが、迷わずに目標の情報へたどり着けるかを比べる実験のデータを、用途ごとに取り出す方法をまとめる。
とくに **1 人の被験者の、表示方法ごとの探索時間と操作ログ** を中心にする。

- SQL は Supabase の SQL Editor（または psql）でそのまま実行できる。
- 例の被験者 ID は `'P01'`。自分の被験者 ID に置き換える。
- 日時は UTC で保存されている。日本時間で見たいときは `started_at AT TIME ZONE 'Asia/Tokyo'` のように変換する。

---

## 0. 準備

### マイグレーション

`migrations/` の次のファイルを順に実行しておく（`000_full_schema.sql` から作った場合は不要）。

| ファイル | 内容 |
|---|---|
| `016_experiment_logs.sql` | 実験の 3 つの表 |
| `017_experiment_participant_profile.sql` | 被験者の属性・プロジェクト名・質問文 |
| `018_experiment_expected_answer.sql` | 課題の正解（模範解答） |
| `022_attempt_confidence.sql` | 質問ごとの自信度（`confidence`）と、迷いの指標のビュー（`attempt_hesitation`。5 章） |

### 課題の書き方（`frontend/src/domain/experiment/taskSets.ts`）

```ts
{
    id: "A",                    // → experiment_sessions.task_set_id
    label: "タスク A",           // 開始画面の選択肢に出る名前
    projectName: "sample_test", // → experiment_sessions.project_name。projects.name と一致するプロジェクトでだけ課題ボタンが出る
    tasks: [
        {
            id: "A-q1",          // → question_attempts.task_id / question_id（同じ値）
            question: "…",       // → question_attempts.question_text（被験者に表示）
            answer: "…",         // → question_attempts.expected_answer（被験者には表示しない。採点用）
        },
    ],
}
```

1 つの課題が 1 つの質問。課題 ID は課題セット内で一意にし、実験を始めたあとに変えない。

### 実験の流れと記録の単位

0. 被験者ごとに 1 回だけ、HomePage の「被験者情報」欄で被験者 ID と属性を入力して「登録して始める」を押す。
   入力した情報は端末（localStorage）に保存され、その被験者のすべての課題で使われる。
1. 実験者が HomePage でプロジェクトを開き、表示方法（構造ベース／時系列ベース）を選ぶ。
2. 被験者が右下の「課題」ボタンからドロワーを開き、課題セットを選んで「課題を始める」を押す。
   ここで **`experiment_sessions` に 1 行** できる（登録した被験者 ID と属性が入る）。
   被験者情報が未登録なら、ドロワーに「ホームで被験者情報を入力する」ボタンが出るので、ホームに戻って登録する。
3. 質問ごとに回答と自信度（5 段階）を入れて送信すると、**`question_attempts` に 1 行**、その質問の間の操作が **`operation_events` に複数行** 入る。
4. 最後の質問を送ったら「ホームへ戻って次の課題へ」を押す。ホームの進み具合の一覧で、その課題セットが「完了 ✓」になる。
   残りの課題セットについても 1〜4 を繰り返す。
5. その被験者の課題がすべて終わったら、ホームの「この被験者の実験を終了」を押す。
   端末に保存している被験者情報と進行状態が消え、次の被験者の入力画面に戻る（送信済みの回答は消えない）。

**1 問の計測範囲**: 前の質問の「回答を送信」（1 問目は「課題を始める」）を押した時刻から、その質問の「回答を送信」を押した時刻まで。

時系列型でタスク A、構造型でタスク B を解く被験者は、同じ `participant_id` のセッションが 2 行になる。
被験者 ID はホームで 1 回だけ入力するので、課題ごとに表記がずれる心配はない（`P01` と `p01` は別人として扱われる）。

---

## 1. テーブルの構造

```
projects
  └ experiment_sessions   1 回の実験（被験者 × 表示方法 × 課題セット）
      └ question_attempts   1 問 = 1 行（質問文・回答・正解・所要時間・集計値）
          └ operation_events  1 問の中の操作を 1 件ずつ（時刻順）
```

### experiment_sessions（1 回の実験）

| 列 | 内容 |
|---|---|
| `id` | セッション ID |
| `participant_id` | 被験者 ID |
| `project_id` / `project_name` | 実験したプロジェクト／課題セットの projectName |
| `rationale_view` | 表示方法。`structure`（構造ベース）／`timeline`（時系列ベース） |
| `task_set_id` | 課題セット ID（例: `A`） |
| `affiliation` / `grade` | 所属／学年 |
| `has_design_work_experience` | デザイン系の業務経験（true/false） |
| `ui_design_years` | UI 設計の経験年数 |
| `started_at` / `finished_at` | 開始（「課題を始める」）／最後の質問を送信して完了した時刻。途中でやめたら `finished_at` は NULL |
| `user_agent` / `viewport_w` / `viewport_h` | ブラウザと画面サイズ |

### question_attempts（1 問）

| 列 | 内容 |
|---|---|
| `session_id` | どのセッションの回答か |
| `question_index` | 出題順（0 始まり） |
| `task_id` / `question_id` | 課題 ID（同じ値） |
| `question_text` / `answer` / `expected_answer` | 質問文／被験者の回答／正解 |
| `started_at` / `submitted_at` / `duration_ms` | 計測開始／送信時刻／所要時間（ミリ秒） |
| `scroll_count` | スクロール回数（後述の「ひとまとまり」単位） |
| `scroll_event_count` / `scroll_distance` | scroll イベントの生の回数／移動量の合計（px） |
| `pan_count` / `zoom_count` | キャンバスのパン／ズームの回数（スクロールとは別に数える） |
| `click_count` / `select_count` | クリック回数／レイヤーを選択した回数 |
| `metrics_by_region` | 領域ごとの内訳（JSON）。例: `{"timeline-track": {"scroll": 5, "scrollEvents": 40, "scrollDistance": 3200, "pan": 0, "zoom": 0, "click": 2}}` |
| `confidence` | 回答への自信度（5 段階。回答と一緒に必ず選ぶ）。1 = まったく自信がない / 2 = あまり自信がない / 3 = どちらともいえない / 4 = やや自信がある / 5 = とても自信がある。022 より前の回答は NULL |

### operation_events（1 件の操作）

| 列 | 内容 |
|---|---|
| `attempt_id` / `session_id` | どの質問・どのセッションの操作か |
| `seq` | その質問の中での順番（0 始まり） |
| `type` | 操作の種類（下表） |
| `occurred_at` / `elapsed_ms` | 発生時刻／その質問の開始からの経過ミリ秒 |
| `region` | 操作した領域（下表） |
| `target` | 操作した要素（JSON）: `tag`, `logId`, `text`（先頭 40 字）, `ariaLabel`, `elementId`, `layerNodeId`, `layerName`, `layer` |
| `detail` | 操作ごとの詳細（JSON。下表） |

| type | 意味 | detail の主な中身 |
|---|---|---|
| `scroll` | スクロール 1 回（ひとまとまり） | `eventCount`, `durationMs`, `dx`, `dy`, `distance`, `scrollLeft`, `scrollTop` |
| `pan` | キャンバスのパン 1 回（wheel・ドラッグ） | `eventCount`, `durationMs`, `dx`, `dy`, `distance` |
| `zoom` | キャンバスのズーム 1 回 | `eventCount`, `durationMs`, `factor`（倍率） |
| `click` | クリック | `x`, `y`, `button` |
| `select` | レイヤーの選択（target に layerName など） | `source`（`tree` / `canvas` / `prototype`）, `cleared` |
| `rationale_toggle` | 設計根拠の表示／非表示の切り替え | `visible` |
| `drawer_open` / `drawer_close` | 課題ドロワーの開閉 | なし |
| `page_reload` | 途中でページを再読み込みした | なし |

**「ひとまとまり」**: 同じ領域で、300ms 未満の間隔で続いた scroll（pan・zoom）イベントを 1 回の操作にまとめたもの。生のイベント数は `detail.eventCount` に残っている。

| region | 場所 |
|---|---|
| `timeline-track` | 時系列パネルの横スクロール |
| `timeline-card-image` | 時系列カードの画像の縦スクロール |
| `timeline-card-comment` | 時系列カードのコメントの縦スクロール（長いコメントを読むとき） |
| `timeline-panel` | 時系列パネル（上の 2 つ以外の部分） |
| `canvas` | キャンバス（パン・ズーム・キャンバス上の選択） |
| `rationale-container` | 構造ベースの設計根拠コンテナ |
| `layer-tree` | 左のレイヤーツリー |
| `unlinked-rationales` | 未紐づけ設計根拠パネル |
| `attribute-panel` | 属性パネル |
| `toolbar` | 上部のツールバー |
| `experiment` | 課題ドロワー（開閉の記録だけ。中の操作は記録しない） |
| `unknown`（`metrics_by_region` のみ）/ NULL | 上のどれにも当たらない場所 |

時系列カードのクリックは `target.logId` が `timeline-card:<設計根拠ID>`、設計根拠コンテナは `rationale-container:<見出し>` になる。
状態グループ（同じコンポーネントの別の状態をまとめたもの）は、左の設計根拠コンテナの「状態」欄に、状態ごとの小さなキャンバスとして出る。小さなキャンバスの拡大アイコン（ポップアップ表示）は `state-canvas-expand:状態「<状態名>」（<ページ名>）` になる。設計根拠に付けた画像（構造型のコンテナ・時系列のカード）も小さなキャンバスで表示し、その拡大アイコンは `image-expand:<欄の名前>`（例: `image-expand:画像`、`image-expand:Step 3 の作業画面`）になる。状態の追加（研究者用）は被験者の回答中は表示しない。小さなキャンバスの中のドラッグ・ホイールは、キャンバスの pan / zoom としては記録しない（region は `rationale-container`）。

---

## 2. 1 人の被験者のデータ

### 2-1. その被験者が実施した実験の一覧

```sql
SELECT id AS session_id, rationale_view, task_set_id, project_name,
       started_at AT TIME ZONE 'Asia/Tokyo'  AS started_jst,
       finished_at AT TIME ZONE 'Asia/Tokyo' AS finished_jst,
       RANK() OVER (ORDER BY started_at)     AS run_order   -- 何回目の実験か（順序効果の確認用）
FROM experiment_sessions
WHERE participant_id = 'P01'
ORDER BY started_at;
```

### 2-2. 表示方法ごとの探索時間と操作回数（1 表示方法 = 1 行）

```sql
SELECT s.rationale_view, s.task_set_id,
       COUNT(a.id)                    AS questions,
       SUM(a.duration_ms) / 1000.0    AS total_sec,
       AVG(a.duration_ms) / 1000.0    AS avg_sec_per_question,
       SUM(a.scroll_count)            AS scroll,
       SUM(a.scroll_distance)         AS scroll_px,
       SUM(a.pan_count)               AS pan,
       SUM(a.zoom_count)              AS zoom,
       SUM(a.click_count)             AS click,
       SUM(a.select_count)            AS select_count
FROM experiment_sessions s
JOIN question_attempts a ON a.session_id = s.id
WHERE s.participant_id = 'P01'
GROUP BY s.id, s.rationale_view, s.task_set_id, s.started_at
ORDER BY s.started_at;
```

### 2-3. 表示方法 × 質問ごとの探索時間と操作回数（1 問 = 1 行）

```sql
SELECT s.rationale_view, s.task_set_id,
       a.question_index + 1         AS q_no,
       a.question_id, a.question_text,
       a.duration_ms / 1000.0       AS sec,
       a.scroll_count, a.scroll_event_count, a.scroll_distance,
       a.pan_count, a.zoom_count, a.click_count, a.select_count,
       a.answer, a.expected_answer
FROM experiment_sessions s
JOIN question_attempts a ON a.session_id = s.id
WHERE s.participant_id = 'P01'
ORDER BY s.started_at, a.question_index;
```

### 2-4. 操作ログを時系列で見る（表示方法 → 質問 → 操作の順）

```sql
SELECT s.rationale_view,
       a.question_index + 1          AS q_no,
       a.question_id,
       e.seq,
       e.elapsed_ms / 1000.0         AS sec_from_question_start,
       e.type, e.region,
       e.target->>'logId'            AS log_id,
       e.target->>'text'             AS text,
       e.target->>'layerName'        AS layer_name,
       e.detail
FROM experiment_sessions s
JOIN question_attempts a ON a.session_id = s.id
JOIN operation_events  e ON e.attempt_id = a.id
WHERE s.participant_id = 'P01'
ORDER BY s.started_at, a.question_index, e.seq;
```

1 つの表示方法・1 つの質問だけ見たいときは、`WHERE` に `AND s.rationale_view = 'timeline' AND a.question_id = 'A-q1'` を足す。

### 2-5. 表示方法ごとの領域別スクロール回数（どこをスクロールしたか）

```sql
SELECT s.rationale_view, r.key AS region,
       SUM((r.value->>'scroll')::int)              AS scroll,
       SUM((r.value->>'scrollDistance')::float)    AS scroll_px,
       SUM((r.value->>'pan')::int)                 AS pan,
       SUM((r.value->>'zoom')::int)                AS zoom,
       SUM((r.value->>'click')::int)               AS click
FROM experiment_sessions s
JOIN question_attempts a ON a.session_id = s.id
CROSS JOIN LATERAL jsonb_each(a.metrics_by_region) r
WHERE s.participant_id = 'P01'
GROUP BY s.rationale_view, r.key
ORDER BY s.rationale_view, scroll DESC;
```

### 2-6. 何をクリック・選択したか

```sql
SELECT s.rationale_view, a.question_id, e.type,
       COALESCE(e.target->>'logId', e.target->>'layerName', e.target->>'text') AS what,
       COUNT(*) AS times
FROM experiment_sessions s
JOIN question_attempts a ON a.session_id = s.id
JOIN operation_events  e ON e.attempt_id = a.id
WHERE s.participant_id = 'P01'
  AND e.type IN ('click', 'select')
GROUP BY 1, 2, 3, 4
ORDER BY 1, 2, times DESC;
```

### 2-7. 探索時間を細かく分ける（質問を読む時間を除く）

`duration_ms` には、ドロワーで質問を読み、回答を書く時間も入っている。
**ドロワーを閉じて画面を探していた時間**だけを見たいときは、開閉の記録から求める。
質問はドロワーの中のボタンで始まるので、各質問の開始時点ではドロワーが開いているとみなす（途中でリロードした質問は、この前提が崩れることがある）。

```sql
WITH toggles AS (
    -- 開始時点でドロワーが開いている（仮の drawer_open を 0ms に置く）
    SELECT a.id AS attempt_id, a.duration_ms, 0 AS elapsed_ms, 'drawer_open' AS type
    FROM question_attempts a
    UNION ALL
    SELECT a.id, a.duration_ms, e.elapsed_ms, e.type
    FROM question_attempts a
    JOIN operation_events e ON e.attempt_id = a.id
    WHERE e.type IN ('drawer_open', 'drawer_close')
),
spans AS (
    SELECT attempt_id, type, elapsed_ms,
           LEAD(elapsed_ms, 1, duration_ms) OVER (PARTITION BY attempt_id ORDER BY elapsed_ms, type DESC) AS next_ms
    FROM toggles
),
drawer AS (
    SELECT attempt_id, SUM(next_ms - elapsed_ms) FILTER (WHERE type = 'drawer_open') AS drawer_open_ms
    FROM spans
    GROUP BY attempt_id
)
SELECT s.rationale_view, a.question_index + 1 AS q_no, a.question_id,
       a.duration_ms / 1000.0                           AS total_sec,
       d.drawer_open_ms / 1000.0                        AS reading_writing_sec,  -- ドロワーを開いていた時間
       (a.duration_ms - d.drawer_open_ms) / 1000.0      AS exploring_sec,        -- ドロワーを閉じて探していた時間
       (SELECT MIN(e.elapsed_ms) FROM operation_events e
         WHERE e.attempt_id = a.id AND e.type IN ('scroll', 'pan', 'zoom', 'click', 'select')) / 1000.0
                                                        AS first_operation_sec   -- 最初に画面を操作するまでの時間
FROM experiment_sessions s
JOIN question_attempts a ON a.session_id = s.id
JOIN drawer d            ON d.attempt_id = a.id
WHERE s.participant_id = 'P01'
ORDER BY s.started_at, a.question_index;
```

### 2-8. 途中でリロードした・やり直した記録を確認する

```sql
-- リロードがあった質問
SELECT s.rationale_view, a.question_id, e.elapsed_ms / 1000.0 AS sec
FROM experiment_sessions s
JOIN question_attempts a ON a.session_id = s.id
JOIN operation_events  e ON e.attempt_id = a.id
WHERE s.participant_id = 'P01' AND e.type = 'page_reload';

-- 同じ表示方法で 2 回以上実験している（やり直し）。完了した最新の 1 回だけ使うなら DISTINCT ON
SELECT DISTINCT ON (participant_id, rationale_view) *
FROM experiment_sessions
WHERE participant_id = 'P01' AND finished_at IS NOT NULL
ORDER BY participant_id, rationale_view, started_at DESC;
```

---

## 3. 全被験者の比較

### 3-1. 被験者ごとに 2 条件を横に並べる（対応のあるデータ）

Wilcoxon の符号順位検定などにそのまま使える形。

```sql
SELECT s.participant_id,
       MAX(s.task_set_id)  FILTER (WHERE s.rationale_view = 'timeline')            AS timeline_task,
       MAX(s.task_set_id)  FILTER (WHERE s.rationale_view = 'structure')           AS structure_task,
       SUM(a.duration_ms)  FILTER (WHERE s.rationale_view = 'timeline')  / 1000.0  AS timeline_sec,
       SUM(a.duration_ms)  FILTER (WHERE s.rationale_view = 'structure') / 1000.0  AS structure_sec,
       SUM(a.scroll_count) FILTER (WHERE s.rationale_view = 'timeline')            AS timeline_scroll,
       SUM(a.scroll_count) FILTER (WHERE s.rationale_view = 'structure')           AS structure_scroll,
       SUM(a.pan_count + a.zoom_count) FILTER (WHERE s.rationale_view = 'structure') AS structure_pan_zoom,
       SUM(a.click_count)  FILTER (WHERE s.rationale_view = 'timeline')            AS timeline_click,
       SUM(a.click_count)  FILTER (WHERE s.rationale_view = 'structure')           AS structure_click
FROM experiment_sessions s
JOIN question_attempts a ON a.session_id = s.id
WHERE s.finished_at IS NOT NULL         -- 最後まで終えた実験だけ
GROUP BY s.participant_id
ORDER BY s.participant_id;
```

### 3-2. 表示方法 × 課題セットごとの平均

```sql
SELECT s.rationale_view, s.task_set_id,
       COUNT(DISTINCT s.participant_id) AS participants,
       AVG(a.duration_ms) / 1000.0      AS avg_sec,
       AVG(a.scroll_count)              AS avg_scroll,
       AVG(a.click_count)               AS avg_click
FROM experiment_sessions s
JOIN question_attempts a ON a.session_id = s.id
GROUP BY 1, 2
ORDER BY 1, 2;
```

### 3-3. 実験の順序（どちらの表示方法を先にやったか）

```sql
SELECT participant_id,
       STRING_AGG(rationale_view || ':' || task_set_id, ' → ' ORDER BY started_at) AS order_of_runs
FROM experiment_sessions
GROUP BY participant_id
ORDER BY participant_id;
```

### 3-4. 被験者の属性ごとに比べる

```sql
SELECT s.has_design_work_experience, s.rationale_view,
       COUNT(DISTINCT s.participant_id) AS participants,
       AVG(a.duration_ms) / 1000.0      AS avg_sec,
       AVG(a.scroll_count)              AS avg_scroll
FROM experiment_sessions s
JOIN question_attempts a ON a.session_id = s.id
GROUP BY 1, 2
ORDER BY 1, 2;
```

`has_design_work_experience` を `grade` や `ui_design_years >= 1` に変えれば、学年別・経験年数別になる。

### 3-5. 回答と正解を並べる（採点用）

```sql
SELECT s.participant_id, s.rationale_view, a.question_id, a.question_text,
       a.expected_answer, a.answer
FROM experiment_sessions s
JOIN question_attempts a ON a.session_id = s.id
ORDER BY a.question_id, s.participant_id;
```

---

## 4. スクロール回数を別の基準で数え直す

記録しているのは 300ms 単位の「ひとまとまり」なので、それより長い間隔でまとめ直すことはできる（細かくすることはできない）。
次は「同じ領域で、前のスクロールが終わってから 1 秒以内に続いたら同じ 1 回」とする例。

```sql
WITH s AS (
    SELECT e.attempt_id, e.region, e.occurred_at,
           LAG(e.occurred_at + make_interval(secs => (e.detail->>'durationMs')::double precision / 1000))
               OVER (PARTITION BY e.attempt_id, e.region ORDER BY e.occurred_at) AS prev_end
    FROM operation_events e
    WHERE e.type = 'scroll'
)
SELECT a.id AS attempt_id, x.participant_id, x.rationale_view, a.question_id,
       a.scroll_count AS scroll_300ms,
       COUNT(s.*) FILTER (WHERE s.prev_end IS NULL OR s.occurred_at - s.prev_end >= interval '1 second') AS scroll_1s
FROM question_attempts a
JOIN experiment_sessions x ON x.id = a.session_id
LEFT JOIN s ON s.attempt_id = a.id
GROUP BY a.id, x.participant_id, x.rationale_view, a.question_id, a.scroll_count, x.started_at, a.question_index
ORDER BY x.participant_id, x.started_at, a.question_index;
```

---

## 5. 自信度と操作ログの「迷い」を照らし合わせる

被験者は、質問ごとに回答と一緒に **自信度（5 段階）** を選ぶ（`question_attempts.confidence`）。
これを操作ログから求めた **迷い** と並べ、**迷わずに着いたのに自信が低い／迷ったのに自信が高い** といったずれを見つける。

### 5-1. 迷いの指標（ビュー `attempt_hesitation`）

`022_attempt_confidence.sql` が作るビュー。1 問 = 1 行で、`question_attempts` の列に次の指標を足したもの。表は増やさず、`operation_events` から毎回計算する。

| 列 | 意味 | 求め方 |
|---|---|---|
| `sec` | 探索時間（秒） | `duration_ms / 1000` |
| `long_pauses` | 手が止まった回数 | 続いた 2 つの操作の間が **10 秒以上** 空いた回数。課題ドロワーを開いていた間（`drawer_open` から次の操作まで＝質問を読む・回答を書く時間）は数えない |
| `reversals` | 行ったり来たりした回数 | 同じ領域で続いたスクロール・パンの向きが **逆** になった回数（右→左、下→上など）。横・縦は大きく動いたほうで判断する |
| `revisits` | 一度見たものをもう一度見た回数 | 同じレイヤーの選び直し（`select`）と、同じ時系列カードのクリック（`timeline-card:…`）の、2 回目以降の回数 |
| `hesitation` | 迷いの度合い（0〜1） | 上の 4 つを、**同じ質問に答えた人の中での順位**（`PERCENT_RANK`、0〜1）にして平均したもの。1 に近いほど、ほかの人より迷った |

- `hesitation` は人どうしの比較なので、同じ質問に答えた人が少ない（3 人未満）と意味がうすい。
- しきい値（10 秒）や指標を変えたいときは、ビューの定義を書き換えて `022_attempt_confidence.sql` を実行し直す（何度実行しても同じ状態になる）。

### 5-2. ずれのある回答を探す（1 問 = 1 行）

```sql
SELECT participant_id, rationale_view, question_index + 1 AS q_no, question_id,
       confidence, hesitation, sec, long_pauses, reversals, revisits,
       CASE
           WHEN hesitation <= 0.33 AND confidence <= 2 THEN '迷わず着いたのに自信が低い'
           WHEN hesitation >= 0.67 AND confidence >= 4 THEN '迷ったのに自信が高い'
           ELSE ''
       END AS mismatch
FROM attempt_hesitation
WHERE confidence IS NOT NULL
--  AND participant_id = 'P01'     -- 1 人に絞るとき
ORDER BY participant_id, rationale_view, question_index;
```

ずれが見つかった回答は、2-4 のクエリでその質問の操作ログを時系列で見て、どこで止まったか・何を行き来したかを確かめる。

### 5-3. 表示方法ごとに、迷いの多さ × 自信度の件数を数える

```sql
SELECT rationale_view,
       CASE WHEN hesitation <= 0.33 THEN '1 迷いが少ない' WHEN hesitation >= 0.67 THEN '3 迷いが多い' ELSE '2 中くらい' END AS hesitation_level,
       COUNT(*) FILTER (WHERE confidence <= 2) AS low_conf,    -- 自信 1〜2
       COUNT(*) FILTER (WHERE confidence = 3)  AS mid_conf,    -- 自信 3
       COUNT(*) FILTER (WHERE confidence >= 4) AS high_conf    -- 自信 4〜5
FROM attempt_hesitation
WHERE confidence IS NOT NULL
GROUP BY rationale_view, hesitation_level
ORDER BY rationale_view, hesitation_level;
```

左上（迷いが少ないのに自信が低い）と右下（迷いが多いのに自信が高い）が、ずれの件数。

### 5-4. 表示方法ごとに、自信度と迷いがどれくらい連動しているか

```sql
SELECT rationale_view,
       COUNT(*) AS n,
       ROUND(CORR(confidence, hesitation)::numeric, 2) AS corr_confidence_hesitation,  -- 負なら「迷うほど自信が低い」（期待どおり）
       ROUND(AVG(confidence), 2) AS avg_confidence,
       ROUND(AVG(hesitation), 2) AS avg_hesitation
FROM attempt_hesitation
WHERE confidence IS NOT NULL
GROUP BY rationale_view;
```

相関が 0 に近い・正になる表示方法では、被験者の自信と実際の探しやすさが合っていない（迷っても自信がある、または迷わなくても自信がない）。

---

## 6. SQL を使わずに取り出す（API）

バックエンドを起動していれば、ブラウザや curl で取れる（開発中は `http://localhost:3000`、フロントエンド経由なら `/api` から）。

| 用途 | URL |
|---|---|
| 1 問 = 1 行の CSV（被験者の属性・質問文・回答・正解・自信度（`confidence`）・各指標つき。Excel で開ける。迷いの指標は入らないので、5 章の SQL で出す） | `GET /api/experiment/export.csv?projectId=<プロジェクトID>`（`projectId` を省くと全プロジェクト） |
| セッションの一覧 | `GET /api/experiment/sessions?projectId=<プロジェクトID>` |
| 1 セッションの操作ログ全件（`attemptId` で質問ごとに分けられる） | `GET /api/experiment/sessions/<セッションID>/events` |

CSV を Python で読む例:

```python
import pandas as pd

df = pd.read_csv("experiment_attempts.csv")          # BOM 付き UTF-8
p01 = df[df.participant_id == "P01"]
print(p01.groupby("rationale_view")[["duration_ms", "scroll_count", "click_count"]].sum())

# 被験者 × 表示方法の表（対応のある比較用）
wide = df.pivot_table(index="participant_id", columns="rationale_view",
                      values=["duration_ms", "scroll_count"], aggfunc="sum")
```

リクエストの例は `backend/test/experiment.http` にある。

---

## 7. 注意

- **プロジェクトを削除すると、実験ログも一緒に消える。** HomePage で削除するとき、ログがあれば確認が 2 回出る。消す前に CSV を書き出しておく。
- 表示方法は実験者が HomePage で選んだものが `rationale_view` に記録される。「タスク A は時系列」のような対応はシステムでは確かめていないので、3-3 のクエリで確認する。
- 課題ドロワーの中の操作（回答の入力など）は操作ログに入らない。開閉だけ記録する。
- 1 問の途中でページを再読み込みしても、同じ質問から続けられる（`page_reload` が記録される）。ただし再読み込みの直前、約 1 秒以内の操作は失われることがある。
