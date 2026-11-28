import { supabase } from '../config/supabase';

// ----------------------------------------------------------------
// 型定義
// ----------------------------------------------------------------
export interface RationaleCommentResponse {
  id: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCommentRequest {
  content: string;
}

// ----------------------------------------------------------------
// DB 行の型（Supabase からの返却値）
// ----------------------------------------------------------------
export interface RationaleCommentRow {
  id: string;
  content: string;
  created_at: string;
  updated_at: string;
}

// ----------------------------------------------------------------
// クエリ
// ----------------------------------------------------------------
export async function selectCommentsByLayerNodeId(
  layerNodeId: string,
): Promise<RationaleCommentRow[]> {
  const { data, error } = await supabase
    .from('rationale_comments')
    .select('id, content, created_at, updated_at')
    .eq('layer_node_id', layerNodeId)
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as RationaleCommentRow[];
}

export async function insertComment(
  layerNodeId: string,
  content: string,
): Promise<RationaleCommentRow> {
  const { data, error } = await supabase
    .from('rationale_comments')
    .insert({ layer_node_id: layerNodeId, content })
    .select('id, content, created_at, updated_at')
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'コメントの保存に失敗しました');
  }

  return data as RationaleCommentRow;
}

export async function deleteCommentById(id: string): Promise<void> {
  const { error } = await supabase.from('rationale_comments').delete().eq('id', id);

  if (error) {
    throw new Error(error.message);
  }
}
