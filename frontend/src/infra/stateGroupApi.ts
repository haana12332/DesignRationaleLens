import type { ComponentStateGroup } from "@/domain/stateGroup"

import { apiClient } from "./apiClient"

/** 状態グループ（同じコンポーネントの別の状態をまとめる）の API */

export type StateInput = { layerNodeId: string; stateName: string }

export async function fetchStateGroups(projectId: string): Promise<ComponentStateGroup[]> {
    return apiClient.get<ComponentStateGroup[]>(`/projects/${projectId}/state-groups`)
}

/** グループを作る。最初の状態が基本状態になる。状態は 2 つ以上 */
export async function createStateGroup(projectId: string, name: string, states: StateInput[]): Promise<ComponentStateGroup> {
    return apiClient.post<ComponentStateGroup>(`/projects/${projectId}/state-groups`, { name, states })
}

export async function renameStateGroup(groupId: string, name: string): Promise<ComponentStateGroup> {
    return apiClient.patch<ComponentStateGroup>(`/state-groups/${groupId}`, { name })
}

export async function addState(groupId: string, state: StateInput): Promise<ComponentStateGroup> {
    return apiClient.post<ComponentStateGroup>(`/state-groups/${groupId}/states`, state)
}

/** 状態名を変える・基本状態にする */
export async function editState(
    stateId: string,
    patch: { stateName?: string; isBase?: true; sortOrder?: number },
): Promise<ComponentStateGroup> {
    return apiClient.patch<ComponentStateGroup>(`/component-states/${stateId}`, patch)
}

/** 状態をグループから外す。残りが 1 つ以下ならグループごと消える（group は null） */
export async function removeState(stateId: string): Promise<{ group: ComponentStateGroup | null }> {
    return apiClient.delete<{ group: ComponentStateGroup | null }>(`/component-states/${stateId}`)
}
