import { supabase } from '../config/supabase';

// ----------------------------------------------------------------
// 型定義
// ----------------------------------------------------------------
export type RationaleTargetKind = 'component' | 'attribute' | 'link' | 'overlay' | 'state';

export interface RationaleResponse {
  id: string;
  /** 設計時の判断型の code */
  determineType: string;
  /** 付け先の種類 */
  target: RationaleTargetKind;
  /** メインのコメント */
  content: string;
  /** 判断型ごとの記録項目 */
  payload: Record<string, unknown>;
  attributeId: string | null;
  attributeType: string | null;
  /** 操作内容（時系列ビュー専用）。構造ビューでは使わない */
  operationContent: string | null;
  /** プロジェクトへの直接紐づけ（一括インポート時に設定） */
  projectId: string | null;
  /**
   * 付いている要素（レイヤー）の id。コンポーネントはその要素、属性はその属性の要素、リンクは起点の要素。
   * 時系列型の一覧（selectProjectRationales）でだけ埋める。ほかでは null
   */
  targetLayerNodeId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** 保存先。属性は「ノード + attribute_type」で指定し、行がなければ作る */
export type RationaleTargetInput =
  | { kind: 'component'; layerNodeId: string }
  | { kind: 'attribute'; layerNodeId: string; attributeType: string }
  | { kind: 'link'; sourceLayerNodeId: string }
  | { kind: 'overlay'; overlayId: string }
  | { kind: 'state'; stateId: string };

export interface CreateRationaleRequest {
  target: RationaleTargetInput;
  determineType: string;
  content: string;
  payload: Record<string, unknown>;
  operationContent?: string | null;
}

export interface UpdateRationaleRequest {
  content: string;
  payload: Record<string, unknown>;
  operationContent?: string | null;
  /** 判断型を変える（時系列型の編集）。省くと変えない */
  determineType?: string;
  /** 付け先を変える（時系列型の編集）。null で未紐づけに戻す。省くと変えない */
  target?: RationaleTargetInput | null;
}

/** 付け先を表す列。使わない列は null */
export interface TargetColumns {
  layer_node_id: string | null;
  attribute_id: string | null;
  screen_transition_id: string | null;
  overlay_id: string | null;
  component_state_id: string | null;
}

export const UNLINKED_COLUMNS: TargetColumns = {
  layer_node_id: null,
  attribute_id: null,
  screen_transition_id: null,
  overlay_id: null,
  component_state_id: null,
};

const COLUMNS =
  'id, layer_node_id, attribute_id, screen_transition_id, overlay_id, component_state_id, project_id, content, determine_type, payload, operation_content, created_at, updated_at';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toResponse(row: any, attributeTypes?: Map<string, string>): RationaleResponse {
  const target: RationaleTargetKind = row.attribute_id
    ? 'attribute'
    : row.screen_transition_id
      ? 'link'
      : row.overlay_id
        ? 'overlay'
        : row.component_state_id
          ? 'state'
          : 'component';
  return {
    id: row.id,
    determineType: row.determine_type,
    target,
    content: row.content ?? '',
    payload: row.payload ?? {},
    attributeId: row.attribute_id ?? null,
    attributeType: row.attribute_id ? attributeTypes?.get(row.attribute_id) ?? null : null,
    operationContent: row.operation_content ?? null,
    projectId: row.project_id ?? null,
    targetLayerNodeId: row.layer_node_id ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ----------------------------------------------------------------
// クエリ
// ----------------------------------------------------------------

/**
 * ノードに付いた設計根拠（判断型があるものだけ。以前の判断型なしのコメントは含めない）。
 * 以前の判断型 #9 から移した overlay の行は、オーバレイを作るまでノードに残っているので除く。
 */
export async function selectComponentRationales(layerNodeId: string): Promise<RationaleResponse[]> {
  const { data, error } = await supabase
    .from('rationale_comments')
    .select(COLUMNS)
    .eq('layer_node_id', layerNodeId)
    .not('determine_type', 'is', null)
    .neq('determine_type', 'overlay')
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => toResponse(r));
}

/** ノードの属性に付いた設計根拠 */
export async function selectAttributeRationales(layerNodeId: string): Promise<RationaleResponse[]> {
  const { data: attrs, error: attrError } = await supabase
    .from('attribute')
    .select('id, attribute_type')
    .eq('layer_node_id', layerNodeId);
  if (attrError) throw new Error(attrError.message);
  if (!attrs || attrs.length === 0) return [];

  const types = new Map(attrs.map((a) => [a.id as string, a.attribute_type as string]));
  const { data, error } = await supabase
    .from('rationale_comments')
    .select(COLUMNS)
    .in('attribute_id', [...types.keys()])
    .not('determine_type', 'is', null)
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => toResponse(r, types));
}

/** 起点レイヤーから画面遷移（screen_transitions）の id を引く。なければ null */
export async function selectScreenTransitionIdBySource(sourceLayerNodeId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('screen_transitions')
    .select('id')
    .eq('source_layer_node_id', sourceLayerNodeId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.id as string | undefined) ?? null;
}

export async function selectLinkRationales(screenTransitionId: string): Promise<RationaleResponse[]> {
  const { data, error } = await supabase
    .from('rationale_comments')
    .select(COLUMNS)
    .eq('screen_transition_id', screenTransitionId)
    .not('determine_type', 'is', null)
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => toResponse(r));
}

/** オーバレイ設計に付いた設計根拠 */
export async function selectOverlayRationales(overlayId: string): Promise<RationaleResponse[]> {
  const { data, error } = await supabase
    .from('rationale_comments')
    .select(COLUMNS)
    .eq('overlay_id', overlayId)
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => toResponse(r));
}

/** 状態（状態グループの 1 要素）に付いた設計根拠 */
export async function selectStateRationales(stateId: string): Promise<RationaleResponse[]> {
  const { data, error } = await supabase
    .from('rationale_comments')
    .select(COLUMNS)
    .eq('component_state_id', stateId)
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => toResponse(r));
}

/** 状態があるか */
export async function componentStateExists(stateId: string): Promise<boolean> {
  const { data, error } = await supabase.from('component_states').select('id').eq('id', stateId).maybeSingle();
  if (error) throw new Error(error.message);
  return data !== null;
}

/** オーバレイがあるか */
export async function overlayExists(overlayId: string): Promise<boolean> {
  const { data, error } = await supabase.from('overlays').select('id').eq('id', overlayId).maybeSingle();
  if (error) throw new Error(error.message);
  return data !== null;
}

/** ノードの属性行の id。なければ値なし（NULL = 未定）で作る */
export async function ensureAttribute(layerNodeId: string, attributeType: string): Promise<string> {
  const { error: upsertError } = await supabase
    .from('attribute')
    .upsert(
      { layer_node_id: layerNodeId, attribute_type: attributeType, value: null, source: null },
      { onConflict: 'layer_node_id,attribute_type', ignoreDuplicates: true },
    );
  if (upsertError) throw new Error(upsertError.message);

  const { data, error } = await supabase
    .from('attribute')
    .select('id')
    .eq('layer_node_id', layerNodeId)
    .eq('attribute_type', attributeType)
    .single();
  if (error || !data) throw new Error(error?.message ?? '属性を作れませんでした');
  return data.id as string;
}

export interface RationaleRow {
  layer_node_id?: string;
  attribute_id?: string;
  screen_transition_id?: string;
  overlay_id?: string;
  component_state_id?: string;
  determine_type: string;
  content: string;
  payload: Record<string, unknown>;
  operation_content?: string | null;
}

export async function insertRationale(row: RationaleRow, attributeType?: string): Promise<RationaleResponse> {
  const { data, error } = await supabase.from('rationale_comments').insert(row).select(COLUMNS).single();
  if (error || !data) throw new Error(error?.message ?? '設計根拠の保存に失敗しました');
  const types = row.attribute_id && attributeType ? new Map([[row.attribute_id, attributeType]]) : undefined;
  return toResponse(data, types);
}

/** 該当がなければ null。columns を渡すと付け先も書き換える */
export async function updateRationaleById(
  id: string,
  input: UpdateRationaleRequest,
  columns?: TargetColumns,
): Promise<RationaleResponse | null> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const patch: Record<string, any> = { content: input.content, payload: input.payload };
  if ('operationContent' in input) patch.operation_content = input.operationContent ?? null;
  if (input.determineType) patch.determine_type = input.determineType;
  if (columns) Object.assign(patch, columns);
  const { data, error } = await supabase
    .from('rationale_comments')
    .update(patch)
    .eq('id', id)
    .select(COLUMNS)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toResponse(data) : null;
}

export async function deleteRationaleById(id: string): Promise<void> {
  const { error } = await supabase.from('rationale_comments').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

/**
 * プロジェクトの全設計根拠を作成日時順で返す（時系列ビュー用）。
 * project_id が設定されている行を直接取得する。
 * determine_type が null の古い行は除く。
 */
export async function selectProjectRationales(projectId: string): Promise<RationaleResponse[]> {
  const { data, error } = await supabase
    .from('rationale_comments')
    .select(COLUMNS)
    .eq('project_id', projectId)
    .not('determine_type', 'is', null)
    .order('created_at', { ascending: true })
    // 同じ時刻の行（以前の一括インポート）は、編集しても順序が変わらないよう id で固定する
    .order('id', { ascending: true });
  if (error) throw new Error(error.message);
  const rows = data ?? [];

  // 属性・リンクに付いた行は、その属性の要素・リンクの起点の要素を引いておく（時系列型の編集で、紐づいた要素を出すため）
  const attributeIds = [...new Set(rows.map((r) => r.attribute_id).filter((id): id is string => !!id))];
  const transitionIds = [...new Set(rows.map((r) => r.screen_transition_id).filter((id): id is string => !!id))];
  const attributes = new Map<string, { layerNodeId: string; attributeType: string }>();
  const sources = new Map<string, string>();
  for (let i = 0; i < attributeIds.length; i += IN_CHUNK) {
    const { data: attrs, error: attrError } = await supabase
      .from('attribute')
      .select('id, layer_node_id, attribute_type')
      .in('id', attributeIds.slice(i, i + IN_CHUNK));
    if (attrError) throw new Error(attrError.message);
    for (const a of attrs ?? []) attributes.set(a.id as string, { layerNodeId: a.layer_node_id as string, attributeType: a.attribute_type as string });
  }
  for (let i = 0; i < transitionIds.length; i += IN_CHUNK) {
    const { data: transitions, error: trError } = await supabase
      .from('screen_transitions')
      .select('id, source_layer_node_id')
      .in('id', transitionIds.slice(i, i + IN_CHUNK));
    if (trError) throw new Error(trError.message);
    for (const t of transitions ?? []) sources.set(t.id as string, t.source_layer_node_id as string);
  }

  const types = new Map([...attributes].map(([id, a]) => [id, a.attributeType]));
  return rows.map((r) => {
    const response = toResponse(r, types);
    if (r.attribute_id) response.targetLayerNodeId = attributes.get(r.attribute_id)?.layerNodeId ?? null;
    else if (r.screen_transition_id) response.targetLayerNodeId = sources.get(r.screen_transition_id) ?? null;
    return response;
  });
}

/** project_id のみで紐づいた未紐づけ設計根拠（layer 指定でフィルタ可） */
export async function selectUnlinkedRationales(projectId: string, layer?: string): Promise<RationaleResponse[]> {
  let query = supabase
    .from('rationale_comments')
    .select(COLUMNS)
    .eq('project_id', projectId)
    .is('layer_node_id', null)
    .is('attribute_id', null)
    .is('screen_transition_id', null)
    .is('overlay_id', null)
    .is('component_state_id', null)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true });

  if (layer) {
    // payload->>'targetLayer' でフィルタ
    query = query.eq('payload->>targetLayer', layer);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => toResponse(r));
}

/** 一括インポート用の行形式 */
export interface BulkRationaleRow {
  projectId: string;
  determineType: string;
  content: string;
  payload: Record<string, unknown>;
  operationContent?: string | null;
  /** 以前の形（コンポーネントへの紐づけだけ）。target があればそちらを使う */
  layerNodeId?: string | null;
  /** 付け先。省くか null なら未紐づけ（layerNodeId があればコンポーネント） */
  target?: RationaleTargetInput | null;
}

/** columns[i] は rows[i] の付け先（省くと layerNodeId だけを見る） */
export async function insertProjectRationalesBulk(
  rows: BulkRationaleRow[],
  columns?: TargetColumns[],
): Promise<RationaleResponse[]> {
  // 一括で入れると全行が同じ created_at になり、時系列の順序が決まらない。
  // ログの並び順どおりに 1ms ずつずらして入れる
  const base = Date.now();
  const inserts = rows.map((r, i) => ({
    created_at: new Date(base + i).toISOString(),
    project_id: r.projectId,
    determine_type: r.determineType,
    content: r.content,
    payload: r.payload,
    operation_content: r.operationContent ?? null,
    ...(columns?.[i] ?? { ...UNLINKED_COLUMNS, layer_node_id: r.layerNodeId ?? null }),
  }));

  const { data, error } = await supabase
    .from('rationale_comments')
    .insert(inserts)
    .select(COLUMNS);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => toResponse(r));
}

/** 未紐づけ設計根拠を layer_node に紐づける */
export async function linkRationaleToNode(id: string, layerNodeId: string): Promise<RationaleResponse | null> {
  const { data, error } = await supabase
    .from('rationale_comments')
    .update({ layer_node_id: layerNodeId })
    .eq('id', id)
    .select(COLUMNS)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toResponse(data) : null;
}

/** .in() の URL が長くなりすぎないよう、id を分けて問い合わせる数 */
const IN_CHUNK = 100;

function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** column が values のどれかに当たる行を、id を分けて問い合わせてまとめる */
async function selectIn(
  table: string,
  columns: string,
  column: string,
  values: readonly string[],
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  extra?: (q: any) => any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<any[]> {
  const results = await Promise.all(
    chunk(values, IN_CHUNK).map(async (part) => {
      let q = supabase.from(table).select(columns).in(column, part);
      if (extra) q = extra(q);
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return data ?? [];
    }),
  );
  return results.flat();
}

/**
 * 判断型の設計根拠が付いているレイヤーノードの id を返す（与えた id の中から）。
 * コンポーネント・属性・状態遷移リンク（起点レイヤー）に付いたものを数える。オーバレイ設計は判断型ではないので除く。
 */
export async function selectLayerNodeIdsWithRationales(layerNodeIds: readonly string[]): Promise<string[]> {
  if (layerNodeIds.length === 0) return [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const withType = (q: any) => q.not('determine_type', 'is', null).neq('determine_type', 'overlay');

  const [componentRows, attrs, transitions] = await Promise.all([
    selectIn('rationale_comments', 'layer_node_id', 'layer_node_id', layerNodeIds, withType),
    selectIn('attribute', 'id, layer_node_id', 'layer_node_id', layerNodeIds),
    selectIn('screen_transitions', 'id, source_layer_node_id', 'source_layer_node_id', layerNodeIds),
  ]);

  const attrNode = new Map<string, string>(attrs.map((a) => [a.id as string, a.layer_node_id as string]));
  const transitionNode = new Map<string, string>(
    transitions.map((t) => [t.id as string, t.source_layer_node_id as string]),
  );

  const [attrRows, linkRows] = await Promise.all([
    attrNode.size > 0 ? selectIn('rationale_comments', 'attribute_id', 'attribute_id', [...attrNode.keys()], withType) : [],
    transitionNode.size > 0
      ? selectIn('rationale_comments', 'screen_transition_id', 'screen_transition_id', [...transitionNode.keys()], withType)
      : [],
  ]);

  const result = new Set<string>();
  for (const r of componentRows) if (r.layer_node_id) result.add(r.layer_node_id as string);
  for (const r of attrRows) {
    const node = attrNode.get(r.attribute_id as string);
    if (node) result.add(node);
  }
  for (const r of linkRows) {
    const node = transitionNode.get(r.screen_transition_id as string);
    if (node) result.add(node);
  }
  return [...result];
}
