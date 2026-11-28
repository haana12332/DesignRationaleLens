import { supabase } from '../config/supabase';

// ----------------------------------------------------------------
// 型定義
// ----------------------------------------------------------------
/**
 * 設計根拠の表示方法。プロジェクト作成時に決め、あとから変えない（比較検証の条件のため）。
 * - structure … 構造ベース（Atomic Design の層・コンポーネント・属性・リンクに沿って見せる）
 * - timeline  … 時系列ベース（設計の判断を記録した順に見せる。今後作る）
 */
export type RationaleView = 'structure' | 'timeline';
export const RATIONALE_VIEWS: readonly RationaleView[] = ['structure', 'timeline'];
export const DEFAULT_RATIONALE_VIEW: RationaleView = 'structure';

export interface ProjectResponse {
  id: string;
  name: string;
  rationaleView: RationaleView;
  createdAt: string;
}

// ----------------------------------------------------------------
// DB 行の型（Supabase からの返却値）
// ----------------------------------------------------------------
export interface ProjectRow {
  id: string;
  name: string;
  rationale_view: RationaleView;
  created_at: string;
}

const COLUMNS = 'id, name, rationale_view, created_at';

// ----------------------------------------------------------------
// クエリ
// ----------------------------------------------------------------
export async function selectAllProjects(): Promise<ProjectRow[]> {
  const { data, error } = await supabase
    .from('projects')
    .select(COLUMNS)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as ProjectRow[];
}

/** 存在すれば削除して true を返す。関連する成果物・設計根拠・実験ログなどは ON DELETE CASCADE で消える */
export async function deleteProjectById(id: string): Promise<boolean> {
  const { data, error } = await supabase.from('projects').delete().eq('id', id).select('id');
  if (error) {
    throw new Error(error.message);
  }
  return (data ?? []).length > 0;
}

export async function insertProject(name: string, rationaleView: RationaleView): Promise<ProjectRow> {
  const { data, error } = await supabase
    .from('projects')
    .insert({ name, rationale_view: rationaleView })
    .select(COLUMNS)
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'project の保存に失敗しました');
  }

  return data as ProjectRow;
}
