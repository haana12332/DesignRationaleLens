import type { LayerNode } from '@/domain/layerTree'

import type { ComponentState, ComponentStateGroup } from '../entities/StateGroup'
import { STATEFUL_LAYERS } from '../entities/StateGroup'

/** ノードが入っている状態グループ。入っていなければ null */
export function groupOfNode(
    groups: readonly ComponentStateGroup[],
    layerNodeId: string,
): ComponentStateGroup | null {
    return groups.find((g) => g.states.some((s) => s.layerNodeId === layerNodeId)) ?? null
}

/** 表示する順の状態。基本状態を先頭に、残りは sortOrder 順 */
export function orderedStates(group: ComponentStateGroup): ComponentState[] {
    return [...group.states].sort((a, b) => {
        if (a.isBase !== b.isBase) return a.isBase ? -1 : 1
        return a.sortOrder - b.sortOrder
    })
}

/** 状態グループに入っているノードの id（レイヤーツリーの印に使う） */
export function stateNodeIds(groups: readonly ComponentStateGroup[]): Set<string> {
    return new Set(groups.flatMap((g) => g.states.map((s) => s.layerNodeId)))
}

/**
 * base（いま選んでいるノード）の別の状態として candidate を加えられるか。
 * 加えられれば null、加えられなければ理由を返す。
 * - 自分自身・ページやテンプレートは加えられない
 * - 同じページの中のノードは加えられない（状態は別ページに置く前提）
 * - 別の状態グループに入っているノードは加えられない
 */
export function canAddState(
    groups: readonly ComponentStateGroup[],
    base: LayerNode,
    candidate: LayerNode,
    layerNodes: readonly LayerNode[],
): string | null {
    if (candidate.id === base.id) return '選択中のレイヤーとは別のレイヤーを選んでください'
    if (!(STATEFUL_LAYERS as readonly string[]).includes(candidate.layer)) {
        return '状態にできるのは有機体（O_）・分子（M_）・原子（A_）のレイヤーです'
    }
    const group = groupOfNode(groups, base.id)
    const other = groupOfNode(groups, candidate.id)
    if (other && other.id !== group?.id) {
        return `このレイヤーはすでに「${other.name || '名前なし'}」の状態グループに入っています`
    }
    if (other && other.id === group?.id) return 'このレイヤーはすでにこのグループの状態です'

    // グループ内のノードと同じページ（同じ GUI 成果物）にあるものは加えられない
    const byId = new Map(layerNodes.map((n) => [n.id, n]))
    const memberPages = new Set(
        (group ? group.states.map((s) => byId.get(s.layerNodeId)?.svgId) : [base.svgId]).filter(Boolean),
    )
    if (memberPages.has(candidate.svgId)) {
        return '同じページの中のレイヤーは状態にできません。別のページにある同じコンポーネントを選んでください'
    }
    return null
}
