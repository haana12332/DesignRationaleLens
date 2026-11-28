import { supabase } from '../config/supabase';

// ----------------------------------------------------------------
// 型定義
// ----------------------------------------------------------------
export interface AttributeResponse {
  id: string;
  layerNodeId: string;
  /** x / fill / characters など */
  attributeType: string;
  /** 形は attribute_type ごとに決まる（フロントの domain/designDecision が元） */
  value: unknown;
  /** この属性に影響を与えている別の属性の id */
  sourceAttributeId: string | null;
}

export interface AttributeDraft {
  layerNodeId: string;
  attributeType: string;
  value: unknown;
}

const COLUMNS = 'id, layer_node_id, attribute_type, value, source';
/** PostgREST が 1 回で返す最大件数 */
const PAGE_SIZE = 1000;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toResponse(row: any): AttributeResponse {
  return {
    id: row.id,
    layerNodeId: row.layer_node_id,
    attributeType: row.attribute_type,
    value: row.value,
    sourceAttributeId: row.source ?? null,
  };
}

// ----------------------------------------------------------------
// クエリ
// ----------------------------------------------------------------

/** プロジェクト内の全ノードの属性（layer_nodes → gui_artifacts をたどって絞り込む） */
export async function selectAttributesByProjectId(projectId: string): Promise<AttributeResponse[]> {
  const rows: AttributeResponse[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('attribute')
      .select(`${COLUMNS}, layer_nodes!inner(gui_artifacts!inner(project_id))`)
      .eq('layer_nodes.gui_artifacts.project_id', projectId)
      .order('id')
      .range(from, from + PAGE_SIZE - 1);

    if (error) throw new Error(error.message);
    rows.push(...(data ?? []).map(toResponse));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
}

/** 成果物に属するノードの id */
export async function selectLayerNodeIdsByArtifactId(artifactId: string): Promise<Set<string>> {
  const { data, error } = await supabase.from('layer_nodes').select('id').eq('gui_artifact_id', artifactId);
  if (error) throw new Error(error.message);
  return new Set((data ?? []).map((r) => r.id as string));
}

/**
 * 属性をまとめて入れる。同じノード・同じ attribute_type の行がすでにあれば何もしない
 * （取り込みを何度やっても重複せず、研究者が付けた source も消えない）。
 */
export async function insertAttributesIgnoringDuplicates(drafts: AttributeDraft[]): Promise<void> {
  if (drafts.length === 0) return;
  const { error } = await supabase.from('attribute').upsert(
    drafts.map((d) => ({
      layer_node_id: d.layerNodeId,
      attribute_type: d.attributeType,
      value: d.value,
      source: null,
    })),
    { onConflict: 'layer_node_id,attribute_type', ignoreDuplicates: true },
  );
  if (error) throw new Error(error.message);
}
