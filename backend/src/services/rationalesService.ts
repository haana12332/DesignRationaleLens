import {
  selectComponentRationales,
  selectAttributeRationales,
  selectScreenTransitionIdBySource,
  selectLinkRationales,
  selectOverlayRationales,
  selectProjectRationales,
  selectUnlinkedRationales,
  insertProjectRationalesBulk,
  linkRationaleToNode,
  selectLayerNodeIdsWithRationales,
  overlayExists,
  componentStateExists,
  selectStateRationales,
  ensureAttribute,
  insertRationale,
  updateRationaleById,
  deleteRationaleById,
  CreateRationaleRequest,
  UpdateRationaleRequest,
  BulkRationaleRow,
  RationaleResponse,
  RationaleTargetInput,
  TargetColumns,
  UNLINKED_COLUMNS,
} from '../models/rationale';
import { supabase } from '../config/supabase';

/** ノードを見ているとき：左（コンポーネント）と右（属性）の設計根拠 */
export async function getNodeRationales(layerNodeId: string) {
  const [component, attributes] = await Promise.all([
    selectComponentRationales(layerNodeId),
    selectAttributeRationales(layerNodeId),
  ]);
  return { component, attributes };
}

/** レイヤーツリーの印付け用：判断型の設計根拠が付いているノードの id */
export async function getLayerNodeIdsWithRationales(layerNodeIds: readonly string[]): Promise<string[]> {
  return selectLayerNodeIdsWithRationales(layerNodeIds);
}

/** 状態遷移リンク（画面遷移）を見ているとき：リンクに付いた設計根拠 */
export async function getLinkRationales(sourceLayerNodeId: string) {
  const screenTransitionId = await selectScreenTransitionIdBySource(sourceLayerNodeId);
  const link = screenTransitionId ? await selectLinkRationales(screenTransitionId) : [];
  return { link };
}

/** オーバレイ設計を見ているとき：オーバレイに付いた設計根拠 */
export async function getOverlayRationales(overlayId: string) {
  return { overlay: await selectOverlayRationales(overlayId) };
}

/** 状態（状態グループの 1 要素）を見ているとき：状態に付いた設計根拠 */
export async function getStateRationales(stateId: string) {
  return { state: await selectStateRationales(stateId) };
}

/** プロジェクトの全設計根拠を作成日時順で返す（時系列ビュー用） */
export async function getProjectRationales(projectId: string): Promise<RationaleResponse[]> {
  return selectProjectRationales(projectId);
}

/** 保存先（状態遷移リンクなど）が DB にないとき */
export class RationaleTargetNotFoundError extends Error {}

/**
 * 付け先（コンポーネント・属性・リンク・オーバレイ）を DB の列にする。null なら未紐づけ。
 * 属性は行がなければ作る。リンク・オーバレイが DB にないときは RationaleTargetNotFoundError
 */
export async function resolveTargetColumns(target: RationaleTargetInput | null): Promise<TargetColumns> {
  if (!target) return { ...UNLINKED_COLUMNS };
  if (target.kind === 'component') return { ...UNLINKED_COLUMNS, layer_node_id: target.layerNodeId };
  if (target.kind === 'attribute') {
    return { ...UNLINKED_COLUMNS, attribute_id: await ensureAttribute(target.layerNodeId, target.attributeType) };
  }
  if (target.kind === 'overlay') {
    if (!(await overlayExists(target.overlayId))) {
      throw new RationaleTargetNotFoundError('オーバレイが見つかりません（まだ保存されていないかもしれません）');
    }
    return { ...UNLINKED_COLUMNS, overlay_id: target.overlayId };
  }
  if (target.kind === 'state') {
    if (!(await componentStateExists(target.stateId))) {
      throw new RationaleTargetNotFoundError('状態が見つかりません（状態グループから外されたかもしれません）');
    }
    return { ...UNLINKED_COLUMNS, component_state_id: target.stateId };
  }
  const screenTransitionId = await selectScreenTransitionIdBySource(target.sourceLayerNodeId);
  if (!screenTransitionId) {
    throw new RationaleTargetNotFoundError('状態遷移リンクが見つかりません（まだ保存されていないリンクかもしれません）');
  }
  return { ...UNLINKED_COLUMNS, screen_transition_id: screenTransitionId };
}

/** 列を insertRationale の形にする（null の列は入れない） */
function definedColumns(columns: TargetColumns): Partial<Record<keyof TargetColumns, string>> {
  const result: Partial<Record<keyof TargetColumns, string>> = {};
  for (const key of Object.keys(columns) as (keyof TargetColumns)[]) {
    const value = columns[key];
    if (value !== null) result[key] = value;
  }
  return result;
}

export async function createRationale(input: CreateRationaleRequest): Promise<RationaleResponse> {
  const base = {
    determine_type: input.determineType,
    content: input.content,
    payload: input.payload,
    operation_content: input.operationContent ?? null,
  };
  const columns = await resolveTargetColumns(input.target);
  const attributeType = input.target.kind === 'attribute' ? input.target.attributeType : undefined;
  return insertRationale({ ...base, ...definedColumns(columns) }, attributeType);
}

/** 内容を書き換える。target を渡したときは付け先も変える（時系列型の編集。project_id はそのまま） */
export async function updateRationale(id: string, input: UpdateRationaleRequest) {
  const columns = 'target' in input ? await resolveTargetColumns(input.target ?? null) : undefined;
  return updateRationaleById(id, input, columns);
}

export async function removeRationale(id: string): Promise<void> {
  await deleteRationaleById(id);
}

export class ProjectNotFoundError extends Error {}

/** HTML ログから一括インポート */
export async function importProjectRationales(
  projectId: string,
  rows: BulkRationaleRow[],
): Promise<{ imported: number; rows: RationaleResponse[] }> {
  const { data: proj, error } = await supabase.from('projects').select('id').eq('id', projectId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!proj) throw new ProjectNotFoundError('プロジェクトが見つかりません');

  // 付け先を行ごとに決める。決められない（リンクがまだない等）行は未紐づけで入れる
  const columns = await Promise.all(
    rows.map(async (r) => {
      const target: RationaleTargetInput | null =
        r.target ?? (r.layerNodeId ? { kind: 'component', layerNodeId: r.layerNodeId } : null);
      try {
        return await resolveTargetColumns(target);
      } catch (err) {
        if (err instanceof RationaleTargetNotFoundError) return { ...UNLINKED_COLUMNS };
        throw err;
      }
    }),
  );
  const result = await insertProjectRationalesBulk(rows, columns);
  return { imported: result.length, rows: result };
}

/** 未紐づけ設計根拠一覧（時系列インポート後の確認用） */
export async function getUnlinkedRationales(projectId: string, layer?: string): Promise<RationaleResponse[]> {
  return selectUnlinkedRationales(projectId, layer);
}

/** 未紐づけ設計根拠を layer_node に紐づける */
export async function linkRationale(id: string, layerNodeId: string): Promise<RationaleResponse> {
  const result = await linkRationaleToNode(id, layerNodeId);
  if (!result) throw new Error('設計根拠が見つかりません');
  return result;
}
