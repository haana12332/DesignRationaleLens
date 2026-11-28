import { supabase } from '../config/supabase';

// ----------------------------------------------------------------
// 型定義
// ----------------------------------------------------------------
export type ExperimentRationaleView = 'structure' | 'timeline';

/** 課題を始める前に聞く被験者の属性 */
export interface ParticipantProfile {
  affiliation: string;
  grade: string;
  hasDesignWorkExperience: boolean;
  uiDesignYears: number;
}

export interface ExperimentSessionResponse {
  id: string;
  participantId: string;
  projectId: string;
  rationaleView: ExperimentRationaleView;
  taskSetId: string;
  /** どのプロジェクトに対する質問か（課題セットの projectName） */
  projectName: string | null;
  profile: ParticipantProfile | null;
  userAgent: string | null;
  viewportW: number | null;
  viewportH: number | null;
  startedAt: string;
  finishedAt: string | null;
}

export interface CreateExperimentSessionRequest {
  participantId: string;
  projectId: string;
  rationaleView: ExperimentRationaleView;
  taskSetId: string;
  projectName: string;
  profile: ParticipantProfile;
  userAgent?: string | null;
  viewportW?: number | null;
  viewportH?: number | null;
  startedAt?: string;
}

const COLUMNS =
  'id, participant_id, project_id, rationale_view, task_set_id, project_name, ' +
  'affiliation, grade, has_design_work_experience, ui_design_years, ' +
  'user_agent, viewport_w, viewport_h, started_at, finished_at';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toResponse(row: any): ExperimentSessionResponse {
  return {
    id: row.id,
    participantId: row.participant_id,
    projectId: row.project_id,
    rationaleView: row.rationale_view,
    taskSetId: row.task_set_id,
    projectName: row.project_name,
    profile:
      row.grade === null && row.affiliation === null
        ? null
        : {
            affiliation: row.affiliation ?? '',
            grade: row.grade ?? '',
            hasDesignWorkExperience: Boolean(row.has_design_work_experience),
            // NUMERIC は文字列で返ることがある
            uiDesignYears: Number(row.ui_design_years ?? 0),
          },
    userAgent: row.user_agent,
    viewportW: row.viewport_w,
    viewportH: row.viewport_h,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
  };
}

// ----------------------------------------------------------------
// クエリ
// ----------------------------------------------------------------
export async function insertExperimentSession(input: CreateExperimentSessionRequest): Promise<ExperimentSessionResponse> {
  const { data, error } = await supabase
    .from('experiment_sessions')
    .insert({
      participant_id: input.participantId,
      project_id: input.projectId,
      rationale_view: input.rationaleView,
      task_set_id: input.taskSetId,
      project_name: input.projectName,
      affiliation: input.profile.affiliation,
      grade: input.profile.grade,
      has_design_work_experience: input.profile.hasDesignWorkExperience,
      ui_design_years: input.profile.uiDesignYears,
      user_agent: input.userAgent ?? null,
      viewport_w: input.viewportW ?? null,
      viewport_h: input.viewportH ?? null,
      ...(input.startedAt ? { started_at: input.startedAt } : {}),
    })
    .select(COLUMNS)
    .single();
  if (error || !data) throw new Error(error?.message ?? '実験セッションの作成に失敗しました');
  return toResponse(data);
}

export async function selectExperimentSessionById(id: string): Promise<ExperimentSessionResponse | null> {
  const { data, error } = await supabase.from('experiment_sessions').select(COLUMNS).eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toResponse(data) : null;
}

export async function countExperimentSessionsByProjectId(projectId: string): Promise<number> {
  const { count, error } = await supabase
    .from('experiment_sessions')
    .select('id', { count: 'exact', head: true })
    .eq('project_id', projectId);
  if (error) {
    // 016 を実行していない環境では表がないので、ログは 0 件とみなす
    if (error.code === '42P01' || /experiment_sessions/.test(error.message)) return 0;
    throw new Error(error.message);
  }
  return count ?? 0;
}

export async function selectExperimentSessions(projectId?: string): Promise<ExperimentSessionResponse[]> {
  let query = supabase.from('experiment_sessions').select(COLUMNS).order('started_at', { ascending: true });
  if (projectId) query = query.eq('project_id', projectId);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []).map(toResponse);
}

export async function updateExperimentSessionFinishedAt(id: string, finishedAt: string): Promise<ExperimentSessionResponse> {
  const { data, error } = await supabase
    .from('experiment_sessions')
    .update({ finished_at: finishedAt })
    .eq('id', id)
    .select(COLUMNS)
    .single();
  if (error || !data) throw new Error(error?.message ?? '実験セッションの更新に失敗しました');
  return toResponse(data);
}
