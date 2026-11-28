import { supabase } from '../config/supabase';

// ----------------------------------------------------------------
// 型定義
// ----------------------------------------------------------------
export interface RequirementResponse {
  id: string;
  projectId: string;
  title: string;
  /** Markdown 形式の本文 */
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateRequirementRequest {
  title: string;
  description?: string;
}

export interface UpdateRequirementRequest {
  title?: string;
  description?: string;
}

const COLUMNS = 'id, project_id, title, description, created_at, updated_at';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toResponse(row: any): RequirementResponse {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    description: row.description,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ----------------------------------------------------------------
// クエリ
// ----------------------------------------------------------------
export async function selectRequirementsByProjectId(projectId: string): Promise<RequirementResponse[]> {
  const { data, error } = await supabase
    .from('requirements')
    .select(COLUMNS)
    .eq('project_id', projectId)
    .order('created_at', { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []).map(toResponse);
}

export async function insertRequirement(
  projectId: string,
  input: CreateRequirementRequest,
): Promise<RequirementResponse> {
  const { data, error } = await supabase
    .from('requirements')
    .insert({ project_id: projectId, title: input.title, description: input.description ?? '' })
    .select(COLUMNS)
    .single();

  if (error || !data) throw new Error(error?.message ?? '要件定義書の保存に失敗しました');
  return toResponse(data);
}

/** 該当がなければ null */
export async function updateRequirementById(
  id: string,
  input: UpdateRequirementRequest,
): Promise<RequirementResponse | null> {
  const patch: Record<string, string> = {};
  if (input.title !== undefined) patch.title = input.title;
  if (input.description !== undefined) patch.description = input.description;

  const { data, error } = await supabase
    .from('requirements')
    .update(patch)
    .eq('id', id)
    .select(COLUMNS)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data ? toResponse(data) : null;
}

export async function deleteRequirementById(id: string): Promise<void> {
  const { error } = await supabase.from('requirements').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
