import {
  clearBaseState,
  deleteComponentState,
  deleteStateGroup,
  insertComponentState,
  insertStateGroup,
  selectComponentState,
  selectStateGroup,
  selectStateGroups,
  StateGroupResponse,
  updateComponentState,
  updateStateGroupName,
} from '../models/stateGroup';

export class StateGroupNotFoundError extends Error {}

export interface StateInput {
  layerNodeId: string;
  stateName: string;
}

export function listStateGroups(projectId: string): Promise<StateGroupResponse[]> {
  return selectStateGroups(projectId);
}

/** グループを作り、状態を順に入れる。最初の状態を基本状態にする */
export async function createStateGroup(projectId: string, name: string, states: StateInput[]): Promise<StateGroupResponse> {
  const groupId = await insertStateGroup(projectId, name);
  try {
    for (const [i, s] of states.entries()) {
      await insertComponentState({ groupId, layerNodeId: s.layerNodeId, stateName: s.stateName, isBase: i === 0, sortOrder: i });
    }
  } catch (err) {
    // 途中で失敗したら、作りかけのグループを残さない
    await deleteStateGroup(groupId);
    throw err;
  }
  return (await selectStateGroup(groupId))!;
}

export async function renameStateGroup(id: string, name: string): Promise<StateGroupResponse> {
  if (!(await updateStateGroupName(id, name))) throw new StateGroupNotFoundError('状態グループが見つかりません');
  return (await selectStateGroup(id))!;
}

/** グループの最後に状態を足す */
export async function addState(groupId: string, input: StateInput): Promise<StateGroupResponse> {
  const group = await selectStateGroup(groupId);
  if (!group) throw new StateGroupNotFoundError('状態グループが見つかりません');
  const sortOrder = group.states.reduce((max, s) => Math.max(max, s.sortOrder), -1) + 1;
  await insertComponentState({
    groupId,
    layerNodeId: input.layerNodeId,
    stateName: input.stateName,
    isBase: group.states.length === 0,
    sortOrder,
  });
  return (await selectStateGroup(groupId))!;
}

/** 状態名・並び順を変える。isBase: true なら、その状態を基本状態にする */
export async function editState(
  id: string,
  patch: { stateName?: string; isBase?: boolean; sortOrder?: number },
): Promise<StateGroupResponse> {
  const state = await selectComponentState(id);
  if (!state) throw new StateGroupNotFoundError('状態が見つかりません');
  // 基本状態は外せない（別の状態を基本状態にすると移る）
  const { isBase, ...rest } = patch;
  if (isBase === true && !state.isBase) {
    await clearBaseState(state.groupId);
    await updateComponentState(id, { ...rest, isBase: true });
  } else {
    await updateComponentState(id, rest);
  }
  return (await selectStateGroup(state.groupId))!;
}

/**
 * 状態をグループから外す。残りが 1 つ以下ならグループごと消す（1 つだけではまとめる意味がない）。
 * 基本状態を外したら、残りの先頭を基本状態にする。消したグループは null を返す
 */
export async function removeState(id: string): Promise<StateGroupResponse | null> {
  const state = await selectComponentState(id);
  if (!state) throw new StateGroupNotFoundError('状態が見つかりません');
  const group = await selectStateGroup(state.groupId);
  const rest = (group?.states ?? []).filter((s) => s.id !== id);
  if (rest.length <= 1) {
    await deleteStateGroup(state.groupId);
    return null;
  }
  await deleteComponentState(id);
  if (state.isBase) await updateComponentState(rest[0].id, { isBase: true });
  return selectStateGroup(state.groupId);
}
