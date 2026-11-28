import { supabase } from '../config/supabase';

// ----------------------------------------------------------------
// 型定義
// ----------------------------------------------------------------
export interface LayerNodeInput {
  id: string;
  figmaId: string;
  layer: string;
  parentId: string | null;
  order: number;
  absorbedIds: string[];
}

export interface CreateGuiArtifactRequest {
  id?: string;
  projectId?: string;
  name: string;
  rawSvg: string;
  canvasX: number;
  canvasY: number;
  layerNodes: LayerNodeInput[];
}

export interface GuiArtifactResponse {
  id: string;
  name: string;
  canvasX: number;
  canvasY: number;
  createdAt: string;
}

export interface UpdateCanvasPositionRequest {
  canvasX: number;
  canvasY: number;
}

export interface UpdateCanvasPositionResponse {
  id: string;
  canvasX: number;
  canvasY: number;
}

// ----------------------------------------------------------------
// GET レスポンス型（layer_nodes を含む）
// ----------------------------------------------------------------
export interface LayerNodeData {
  id: string;
  figmaId: string;
  layer: string;
  parentId: string | null;
  order: number;
  absorbedIds: string[];
}

export interface GuiArtifactWithNodesResponse {
  id: string;
  name: string;
  rawSvg: string;
  canvasX: number;
  canvasY: number;
  createdAt: string;
  layerNodes: LayerNodeData[];
}

// ----------------------------------------------------------------
// DB 行の型（Supabase からの返却値）
// ----------------------------------------------------------------
export interface GuiArtifactRow {
  id: string;
  name: string;
  canvas_x: number;
  canvas_y: number;
  created_at: string;
}

// ----------------------------------------------------------------
// クエリ
// ----------------------------------------------------------------
export async function insertGuiArtifact(data: {
  id?: string;
  projectId?: string;
  name: string;
  rawSvg: string;
  canvasX: number;
  canvasY: number;
}): Promise<GuiArtifactRow> {
  const row: Record<string, unknown> = {
    name: data.name,
    raw_svg: data.rawSvg,
    canvas_x: data.canvasX,
    canvas_y: data.canvasY,
  };
  if (data.id) row.id = data.id;
  if (data.projectId) row.project_id = data.projectId;

  const { data: artifact, error } = await supabase
    .from('gui_artifacts')
    .insert(row)
    .select('id, name, canvas_x, canvas_y, created_at')
    .single();

  if (error || !artifact) {
    throw new Error(error?.message ?? 'gui_artifact の保存に失敗しました');
  }

  return artifact as GuiArtifactRow;
}

export async function insertLayerNodes(
  artifactId: string,
  nodes: LayerNodeInput[],
): Promise<void> {
  const rows = nodes.map((n) => ({
    id: n.id,
    gui_artifact_id: artifactId,
    figma_id: n.figmaId,
    layer: n.layer,
    parent_id: n.parentId ?? null,
    order: n.order,
    absorbed_ids: n.absorbedIds,
  }));

  const { error } = await supabase.from('layer_nodes').insert(rows);
  if (error) {
    throw new Error(error.message);
  }
}

export async function selectGuiArtifactsByProjectId(
  projectId: string,
): Promise<GuiArtifactWithNodesResponse[]> {
  const { data, error } = await supabase
    .from('gui_artifacts')
    .select(`
      id, name, raw_svg, canvas_x, canvas_y, created_at,
      layer_nodes (
        id, figma_id, layer, parent_id, order, absorbed_ids
      )
    `)
    .eq('project_id', projectId)
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data ?? []).map((row: any) => ({
    id: row.id,
    name: row.name,
    rawSvg: row.raw_svg,
    canvasX: row.canvas_x,
    canvasY: row.canvas_y,
    createdAt: row.created_at,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    layerNodes: (row.layer_nodes ?? []).map((n: any) => ({
      id: n.id,
      figmaId: n.figma_id,
      layer: n.layer,
      parentId: n.parent_id ?? null,
      order: n.order,
      absorbedIds: n.absorbed_ids ?? [],
    })),
  }));
}

export async function deleteGuiArtifactById(id: string): Promise<void> {
  const { error } = await supabase
    .from('gui_artifacts')
    .delete()
    .eq('id', id);

  if (error) {
    throw new Error(error.message);
  }
}

export async function updateArtifactCanvas(
  id: string,
  canvasX: number,
  canvasY: number,
): Promise<void> {
  const { error } = await supabase
    .from('gui_artifacts')
    .update({ canvas_x: canvasX, canvas_y: canvasY })
    .eq('id', id);

  if (error) {
    throw new Error(error.message);
  }
}
