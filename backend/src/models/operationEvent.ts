import { supabase } from '../config/supabase';

// ----------------------------------------------------------------
// 型定義
// ----------------------------------------------------------------
export const OPERATION_EVENT_TYPES = [
  'scroll',
  'pan',
  'zoom',
  'click',
  'select',
  'drawer_open',
  'drawer_close',
  'rationale_toggle',
  'page_reload',
] as const;
export type OperationEventType = (typeof OPERATION_EVENT_TYPES)[number];

export interface OperationEventInput {
  seq: number;
  type: OperationEventType;
  occurredAt: string;
  elapsedMs: number;
  region: string | null;
  target: Record<string, unknown> | null;
  detail: Record<string, unknown> | null;
}

export interface OperationEventResponse extends OperationEventInput {
  id: string;
  attemptId: string;
  sessionId: string;
}

const COLUMNS = 'id, attempt_id, session_id, seq, type, occurred_at, elapsed_ms, region, target, detail';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toResponse(row: any): OperationEventResponse {
  return {
    id: row.id,
    attemptId: row.attempt_id,
    sessionId: row.session_id,
    seq: row.seq,
    type: row.type,
    occurredAt: row.occurred_at,
    elapsedMs: row.elapsed_ms,
    region: row.region,
    target: row.target,
    detail: row.detail,
  };
}

// ----------------------------------------------------------------
// クエリ
// ----------------------------------------------------------------
/** その質問のイベントを入れ替える（再送しても重複しないように、いったん消してから入れる） */
export async function replaceOperationEvents(
  attemptId: string,
  sessionId: string,
  events: OperationEventInput[],
): Promise<void> {
  const { error: delError } = await supabase.from('operation_events').delete().eq('attempt_id', attemptId);
  if (delError) throw new Error(delError.message);
  if (events.length === 0) return;

  const rows = events.map((e) => ({
    attempt_id: attemptId,
    session_id: sessionId,
    seq: e.seq,
    type: e.type,
    occurred_at: e.occurredAt,
    elapsed_ms: Math.round(e.elapsedMs),
    region: e.region,
    target: e.target,
    detail: e.detail,
  }));
  // 一度に送る行数を抑える（PostgREST のリクエストが大きくなりすぎないように）
  const CHUNK = 1000;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const { error } = await supabase.from('operation_events').insert(rows.slice(i, i + CHUNK));
    if (error) throw new Error(error.message);
  }
}

export async function selectOperationEventsBySessionId(sessionId: string): Promise<OperationEventResponse[]> {
  // PostgREST の既定の上限（1000 行）を超えても全件取れるよう、ページングして読む
  const PAGE = 1000;
  const all: OperationEventResponse[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('operation_events')
      .select(COLUMNS)
      .eq('session_id', sessionId)
      .order('occurred_at', { ascending: true })
      .order('seq', { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []).map(toResponse);
    all.push(...rows);
    if (rows.length < PAGE) break;
  }
  return all;
}
