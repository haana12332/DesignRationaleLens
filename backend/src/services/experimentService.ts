import {
  insertExperimentSession,
  selectExperimentSessionById,
  selectExperimentSessions,
  updateExperimentSessionFinishedAt,
  CreateExperimentSessionRequest,
  ExperimentSessionResponse,
} from '../models/experimentSession';
import {
  upsertQuestionAttempt,
  selectQuestionAttemptsBySessionIds,
  AttemptMetrics,
  QuestionAttemptResponse,
} from '../models/questionAttempt';
import {
  replaceOperationEvents,
  selectOperationEventsBySessionId,
  OperationEventInput,
  OperationEventResponse,
} from '../models/operationEvent';

export interface SubmitAttemptRequest {
  taskId: string;
  questionId: string;
  questionIndex: number;
  questionText: string;
  /** 省略したときは空文字 */
  expectedAnswer?: string;
  startedAt: string;
  submittedAt: string;
  answer: string;
  /** 回答への自信度（1〜5）。省略・null は未入力 */
  confidence?: number | null;
  metrics: AttemptMetrics;
  events: OperationEventInput[];
}

export class NotFoundError extends Error {}

export async function createSession(input: CreateExperimentSessionRequest): Promise<ExperimentSessionResponse> {
  return insertExperimentSession({ ...input, participantId: input.participantId.trim() });
}

export async function listSessions(projectId?: string): Promise<ExperimentSessionResponse[]> {
  return selectExperimentSessions(projectId);
}

export async function finishSession(sessionId: string): Promise<ExperimentSessionResponse> {
  const session = await selectExperimentSessionById(sessionId);
  if (!session) throw new NotFoundError('実験セッションが見つかりません');
  // 再送で終了時刻が後ろにずれないよう、最初の 1 回だけ記録する
  if (session.finishedAt) return session;
  return updateExperimentSessionFinishedAt(sessionId, new Date().toISOString());
}

/** 1 問分の回答・集計値・イベント列を保存する。所要時間は開始と送信の時刻から求める */
export async function submitAttempt(sessionId: string, input: SubmitAttemptRequest): Promise<QuestionAttemptResponse> {
  const session = await selectExperimentSessionById(sessionId);
  if (!session) throw new NotFoundError('実験セッションが見つかりません');

  const durationMs = Math.max(0, Math.round(Date.parse(input.submittedAt) - Date.parse(input.startedAt)));
  const attempt = await upsertQuestionAttempt({
    sessionId,
    taskId: input.taskId,
    questionId: input.questionId,
    questionIndex: input.questionIndex,
    questionText: input.questionText,
    expectedAnswer: input.expectedAnswer ?? '',
    startedAt: input.startedAt,
    submittedAt: input.submittedAt,
    durationMs,
    answer: input.answer,
    confidence: input.confidence ?? null,
    metrics: input.metrics,
  });
  await replaceOperationEvents(attempt.id, sessionId, input.events);
  return attempt;
}

export async function getSessionEvents(sessionId: string): Promise<OperationEventResponse[]> {
  return selectOperationEventsBySessionId(sessionId);
}

// ----------------------------------------------------------------
// CSV 出力（1 問 = 1 行）
// ----------------------------------------------------------------
const CSV_HEADER = [
  'session_id', 'participant_id', 'project_id', 'project_name', 'rationale_view', 'task_set_id',
  'affiliation', 'grade', 'has_design_work_experience', 'ui_design_years',
  'question_index', 'task_id', 'question_id', 'question_text', 'expected_answer', 'started_at', 'submitted_at', 'duration_ms',
  'scroll_count', 'scroll_event_count', 'scroll_distance', 'pan_count', 'zoom_count',
  'click_count', 'select_count', 'metrics_by_region', 'answer', 'confidence',
];

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const s = typeof value === 'string' ? value : typeof value === 'object' ? JSON.stringify(value) : String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function exportAttemptsCsv(projectId?: string): Promise<string> {
  const sessions = await selectExperimentSessions(projectId);
  const attempts = await selectQuestionAttemptsBySessionIds(sessions.map((s) => s.id));
  const sessionById = new Map(sessions.map((s) => [s.id, s]));

  const rows = attempts
    .map((a) => ({ a, s: sessionById.get(a.sessionId)! }))
    .sort((x, y) =>
      x.s.startedAt.localeCompare(y.s.startedAt) || x.a.questionIndex - y.a.questionIndex,
    )
    .map(({ a, s }) =>
      [
        s.id, s.participantId, s.projectId, s.projectName, s.rationaleView, s.taskSetId,
        s.profile?.affiliation, s.profile?.grade, s.profile?.hasDesignWorkExperience, s.profile?.uiDesignYears,
        a.questionIndex, a.taskId, a.questionId, a.questionText, a.expectedAnswer, a.startedAt, a.submittedAt, a.durationMs,
        a.metrics.scrollCount, a.metrics.scrollEventCount, a.metrics.scrollDistance,
        a.metrics.panCount, a.metrics.zoomCount, a.metrics.clickCount, a.metrics.selectCount,
        a.metrics.byRegion, a.answer, a.confidence,
      ].map(csvCell).join(','),
    );

  // Excel で文字化けしないよう BOM を付ける
  return '﻿' + [CSV_HEADER.join(','), ...rows].join('\r\n') + '\r\n';
}
