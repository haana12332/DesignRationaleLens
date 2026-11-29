import { useMemo } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import type { RationalePayload } from "@/domain/designDecision"
import {
    createRationale,
    createTimelineStep,
    deleteRationale,
    fetchLayerNodeIdsWithRationales,
    fetchLinkRationales,
    fetchNodeRationales,
    fetchOverlayRationales,
    fetchStateRationales,
    fetchProjectRationales,
    fetchUnlinkedRationales,
    linkRationale,
    toTargetInput,
    updateRationale,
} from "@/infra/rationaleApi"
import type { RationaleTargetInput, TimelineStepInput } from "@/infra/rationaleApi"

/** ノードの設計根拠（左: コンポーネント / 右: 属性） */
export function useNodeRationales(layerNodeId: string | null) {
    return useQuery({
        queryKey: ["rationales", "node", layerNodeId],
        queryFn: () => fetchNodeRationales(layerNodeId!),
        enabled: !!layerNodeId,
    })
}

/**
 * 判断型の設計根拠が付いているレイヤーノードの id（レイヤーツリーの色付け用）。
 * 設計根拠を追加・削除すると ["rationales"] ごと読み直されるので、印もそれに追従する。
 */
export function useLayerNodeIdsWithRationales(layerNodeIds: readonly string[]) {
    const sorted = useMemo(() => [...layerNodeIds].sort(), [layerNodeIds])
    const { data } = useQuery({
        queryKey: ["rationales", "presence", sorted],
        queryFn: () => fetchLayerNodeIdsWithRationales(sorted),
        enabled: sorted.length > 0,
    })
    return useMemo(() => new Set(data ?? []), [data])
}

/** 状態遷移リンクの設計根拠（起点レイヤーの id で引く） */
export function useLinkRationales(sourceLayerNodeId: string | null) {
    return useQuery({
        queryKey: ["rationales", "link", sourceLayerNodeId],
        queryFn: () => fetchLinkRationales(sourceLayerNodeId!),
        enabled: !!sourceLayerNodeId,
    })
}

/** オーバレイ設計の設計根拠 */
export function useOverlayRationales(overlayId: string | null) {
    return useQuery({
        queryKey: ["rationales", "overlay", overlayId],
        queryFn: () => fetchOverlayRationales(overlayId!),
        enabled: !!overlayId,
    })
}

/** 状態（状態グループの 1 要素）の設計根拠 */
export function useStateRationales(stateId: string | null) {
    return useQuery({
        queryKey: ["rationales", "state", stateId],
        queryFn: () => fetchStateRationales(stateId!),
        enabled: !!stateId,
    })
}

/** プロジェクトの全設計根拠を作成日時順で返す（時系列ビュー用） */
export function useProjectRationales(projectId: string | null) {
    return useQuery({
        queryKey: ["rationales", "project", projectId],
        queryFn: () => fetchProjectRationales(projectId!),
        enabled: !!projectId,
    })
}

/** プロジェクト内の未紐づけ設計根拠（層フィルタ対応） */
export function useUnlinkedRationales(projectId: string | null, layer?: string) {
    return useQuery({
        queryKey: ["rationales", "unlinked", projectId, layer],
        queryFn: () => fetchUnlinkedRationales(projectId!, layer),
        enabled: !!projectId,
    })
}

/** 未紐づけ設計根拠を layer_node に紐づける */
export function useLinkRationale() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, layerNodeId }: { id: string; layerNodeId: string }) => linkRationale(id, layerNodeId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["rationales"] })
        },
    })
}

/** 時系列ログのステップの追加・修正・削除（研究者の手入力用） */
export function useTimelineStepMutations(projectId: string) {
    const queryClient = useQueryClient()
    const refresh = () => queryClient.invalidateQueries({ queryKey: ["rationales"] })

    const create = useMutation({
        mutationFn: (step: TimelineStepInput) => createTimelineStep(projectId, step),
        onSuccess: refresh,
    })
    const update = useMutation({
        // 時系列型の編集では、判断型と付け先（キャンバスで選んだ要素）も書き換える
        mutationFn: ({ id, ...step }: TimelineStepInput & { id: string }) =>
            updateRationale(id, {
                content: step.content,
                payload: step.payload as RationalePayload,
                operationContent: step.operationContent,
                determineType: step.determineType,
                target: toTargetInput(step.target),
            }),
        onSuccess: refresh,
    })
    const remove = useMutation({
        mutationFn: (id: string) => deleteRationale(id),
        onSuccess: refresh,
    })
    return { create, update, remove }
}

/** 設計根拠の追加・修正・削除。終わったら設計根拠と属性（属性の行が増えることがある）を読み直す */
export function useRationaleMutations() {
    const queryClient = useQueryClient()
    const refresh = () =>
        Promise.all([
            queryClient.invalidateQueries({ queryKey: ["rationales"] }),
            queryClient.invalidateQueries({ queryKey: ["attributes"] }),
        ])

    const create = useMutation({
        mutationFn: (input: { target: RationaleTargetInput; determineType: string; content: string; payload: RationalePayload }) =>
            createRationale(input),
        onSuccess: refresh,
    })
    const update = useMutation({
        mutationFn: ({ id, ...input }: { id: string; content: string; payload: RationalePayload }) => updateRationale(id, input),
        onSuccess: refresh,
    })
    const remove = useMutation({
        mutationFn: (id: string) => deleteRationale(id),
        onSuccess: refresh,
    })
    return { create, update, remove }
}
