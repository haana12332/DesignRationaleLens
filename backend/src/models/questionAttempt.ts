import { supabase } from '../config/supabase';

// ----------------------------------------------------------------
// 型定義
// ----------------------------------------------------------------
export interface RegionMetrics {
  scroll: number;
  scrollEvents: number;
  scrollDistance: number;
  pan: number;
  zoom: number;
  click: number;
}

export interface AttemptMetrics {
  scrollCount: number;
  scrollEventCount: number;
  scrollDistance: number;
  panCount: number;
  zoomCount: number;
  clickCount: number;
  selectCount: number;
  byRegion: Record<string, RegionMetrics>;
}

export interface QuestionAttemptResponse {
  id: string;
  sessionId: string;
  taskId: string;
  questionId: string;
  questionIndex: number;
  /** 出題した質問文（回答と 1 対 1） */
  questionText: string;
  /** 正解（模範解答）。採点用 */
  expectedAnswer: string;
  startedAt: string;
  submittedAt: string;
  durationMs: number;
  answer: string;
  /** 回答への自信度（1〜5）。022 より前の回答・未入力は null */
  confidence: number | null;
  metrics: AttemptMetrics;
}

export interface UpsertQuestionAttemptInput {
  sessionId: string;
  taskId: string;
  questionId: string;
  questionIndex: number;
  questionText: string;
  expectedAnswer: string;
  startedAt: string;
  submittedAt: string;
  durationMs: number;
  answer: string;
  confidence: number | null;
  metrics: AttemptMetrics;
}


// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toResponse(row: any): QuestionAttemptResponse {
  return {
    id: row.id,
    sessionId: row.session_id,
    taskId: row.task_id,
    questionId: row.question_id,
    questionIndex: row.question_index,
    questionText: row.question_text,
    expectedAnswer: row.expected_answer ?? '',
    startedAt: row.started_at,
    submittedAt: row.submitted_at,
    durationMs: row.duration_ms,
    answer: row.answer,
    // 022 を実行する前の DB には列がない
    confidence: typeof row.confidence === 'number' ? row.confidence : null,
    metrics: {
      scrollCount: row.scroll_count,
      scrollEventCount: row.scroll_event_count,
      scrollDistance: row.scroll_distance,
      panCount: row.pan_count,
      zoomCount: row.zoom_count,
      clickCount: row.click_count,
      selectCount: row.select_count,
      byRegion: row.metrics_by_region ?? {},
    },
  };
}

// ----------------------------------------------------------------
// クエリ
// ----------------------------------------------------------------
/** 同じセッション・同じ質問の再送は上書きする（送信失敗時の再送で重複しないように） */
export async function upsertQuestionAttempt(input: UpsertQuestionAttemptInput): Promise<QuestionAttemptResponse> {
  const m = input.metrics;
  const { data, error } = await supabase
    .from('question_attempts')
    .upsert(
      {
        session_id: input.sessionId,
        task_id: input.taskId,
        question_id: input.questionId,
        question_index: input.questionIndex,
        question_text: input.questionText,
        expected_answer: input.expectedAnswer,
        started_at: input.startedAt,
        submitted_at: input.submittedAt,
        duration_ms: input.durationMs,
        answer: input.answer,
        // 自信度があるときだけ書く（022 を実行する前の DB でも、自信度なしの回答は保存できるように）
        ...(input.confidence !== null ? { confidence: input.confidence } : {}),
        scroll_count: m.scrollCount,
        scroll_event_count: m.scrollEventCount,
        scroll_distance: m.scrollDistance,
        pan_count: m.panCount,
        zoom_count: m.zoomCount,
        click_count: m.clickCount,
        select_count: m.selectCount,
        metrics_by_region: m.byRegion,
      },
      { onConflict: 'session_id,question_id' },
    )
    .select('*')
    .single();
  if (error && /confidence/.test(error.message)) {
    throw new Error(`${error.message}（自信度を保存する列がありません。migrations/022_attempt_confidence.sql を実行してください）`);
  }
  if (error || !data) throw new Error(error?.message ?? '回答の保存に失敗しました');
  return toResponse(data);
}

export async function selectQuestionAttemptsBySessionIds(sessionIds: string[]): Promise<QuestionAttemptResponse[]> {
  if (sessionIds.length === 0) return [];
  const { data, error } = await supabase
    .from('question_attempts')
    // 022（confidence）を実行する前の DB でも読めるように、列を指定しない
    .select('*')
    .in('session_id', sessionIds)
    .order('question_index', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map(toResponse);
}
