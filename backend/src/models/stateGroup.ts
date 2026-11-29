import { supabase } from '../config/supabase';

// ----------------------------------------------------------------
// 型定義
// ----------------------------------------------------------------

/** 状態 1 つ（= レイヤーノード 1 つ） */
export interface ComponentStateResponse {
  id: string;
  groupId: string;
  layerNodeId: string;
  stateName: string;
  isBase: boolean;
  sortOrder: number;
}

/** 状態グループ（同じコンポーネントの状態のまとまり） */
export interface StateGroupResponse {
  id: string;
  projectId: string;
  name: string;
  states: ComponentStateResponse[];
}

/** 一意制約の違反（すでに別のグループに入っているノードなど） */
export class StateConflictError extends Error {}

const STATE_COLUMNS = 'id, group_id, layer_node_id, state_name, is_base, sort_order';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toState(row: any): ComponentStateResponse {
  return {
    id: row.id,
    groupId: row.group_id,
    layerNodeId: row.layer_node_id,
    stateName: row.state_name,
    isBase: row.is_base,
    sortOrder: row.sort_order,
  };
}

function check(error: { code?: string; message: string } | null) {
  if (!error) return;
  // 23505: unique_violation
  if (error.code === '23505') throw new StateConflictError('このレイヤーはすでに別の状態グループに入っています');
  throw new Error(error.message);
}

// ----------------------------------------------------------------
// クエリ
// ----------------------------------------------------------------

export async function selectStateGroups(projectId: string): Promise<StateGroupResponse[]> {
  const { data, error } = await supabase
    .from('component_state_groups')
    .select(`id, project_id, name, component_states (${STATE_COLUMNS})`)
    .eq('project_id', projectId)
    .order('created_at', { ascending: true });
  check(error);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data ?? []).map((row: any) => ({
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    states: ((row.component_states ?? []) as unknown[])
      .map(toState)
      .sort((a, b) => a.sortOrder - b.sortOrder),
  }));
}

export async function selectStateGroup(id: string): Promise<StateGroupResponse | null> {
  const { data, error } = await supabase
    .from('component_state_groups')
    .select(`id, project_id, name, component_states (${STATE_COLUMNS})`)
    .eq('id', id)
    .maybeSingle();
  check(error);
  if (!data) return null;
  return {
    id: data.id,
    projectId: data.project_id,
    name: data.name,
    states: ((data.component_states ?? []) as unknown[]).map(toState).sort((a, b) => a.sortOrder - b.sortOrder),
  };
}

export async function insertStateGroup(projectId: string, name: string): Promise<string> {
  const { data, error } = await supabase
    .from('component_state_groups')
    .insert({ project_id: projectId, name })
    .select('id')
    .single();
  check(error);
  return data!.id as string;
}

export async function updateStateGroupName(id: string, name: string): Promise<boolean> {
  const { data, error } = await supabase.from('component_state_groups').update({ name }).eq('id', id).select('id');
  check(error);
  return (data ?? []).length > 0;
}

export async function deleteStateGroup(id: string): Promise<void> {
  const { error } = await supabase.from('component_state_groups').delete().eq('id', id);
  check(error);
}

export async function insertComponentState(input: {
  groupId: string;
  layerNodeId: string;
  stateName: string;
  isBase: boolean;
  sortOrder: number;
}): Promise<ComponentStateResponse> {
  const { data, error } = await supabase
    .from('component_states')
    .insert({
      group_id: input.groupId,
      layer_node_id: input.layerNodeId,
      state_name: input.stateName,
      is_base: input.isBase,
      sort_order: input.sortOrder,
    })
    .select(STATE_COLUMNS)
    .single();
  check(error);
  return toState(data);
}

export async function selectComponentState(id: string): Promise<ComponentStateResponse | null> {
  const { data, error } = await supabase.from('component_states').select(STATE_COLUMNS).eq('id', id).maybeSingle();
  check(error);
  return data ? toState(data) : null;
}

export async function updateComponentState(
  id: string,
  patch: { stateName?: string; isBase?: boolean; sortOrder?: number },
): Promise<void> {
  const row: Record<string, unknown> = {};
  if (patch.stateName !== undefined) row.state_name = patch.stateName;
  if (patch.isBase !== undefined) row.is_base = patch.isBase;
  if (patch.sortOrder !== undefined) row.sort_order = patch.sortOrder;
  if (Object.keys(row).length === 0) return;
  const { error } = await supabase.from('component_states').update(row).eq('id', id);
  check(error);
}

/** グループの基本状態を外す（基本状態を移す前に呼ぶ） */
export async function clearBaseState(groupId: string): Promise<void> {
  const { error } = await supabase.from('component_states').update({ is_base: false }).eq('group_id', groupId).eq('is_base', true);
  check(error);
}

export async function deleteComponentState(id: string): Promise<void> {
  const { error } = await supabase.from('component_states').delete().eq('id', id);
  check(error);
}
