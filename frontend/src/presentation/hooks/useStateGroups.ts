import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import type { ComponentStateGroup } from "@/domain/stateGroup"
import { addState, createStateGroup, editState, fetchStateGroups, removeState } from "@/infra/stateGroupApi"
import type { StateInput } from "@/infra/stateGroupApi"

const EMPTY: readonly ComponentStateGroup[] = []

/** プロジェクトの状態グループ（同じコンポーネントの別の状態のまとまり） */
export function useStateGroups(projectId: string | null | undefined) {
    const query = useQuery({
        queryKey: ["stateGroups", projectId],
        queryFn: () => fetchStateGroups(projectId!),
        enabled: !!projectId,
    })
    return { groups: query.data ?? EMPTY, query }
}

/** 状態グループの作成・状態の追加・変更・削除。終わったら一覧を読み直す */
export function useStateGroupMutations(projectId: string | null | undefined) {
    const queryClient = useQueryClient()
    const refresh = () => queryClient.invalidateQueries({ queryKey: ["stateGroups"] })

    const create = useMutation({
        mutationFn: ({ name, states }: { name: string; states: StateInput[] }) => createStateGroup(projectId!, name, states),
        onSuccess: refresh,
    })
    const add = useMutation({
        mutationFn: ({ groupId, state }: { groupId: string; state: StateInput }) => addState(groupId, state),
        onSuccess: refresh,
    })
    const edit = useMutation({
        mutationFn: ({ stateId, patch }: { stateId: string; patch: { stateName?: string; isBase?: true } }) => editState(stateId, patch),
        onSuccess: refresh,
    })
    const remove = useMutation({
        mutationFn: (stateId: string) => removeState(stateId),
        onSuccess: refresh,
    })
    return { create, add, edit, remove }
}
