import type { LayerNode } from "@/domain/layerTree"
import type { Overlay } from "@/domain/overlay"
import type { ScreenTransition } from "@/domain/prototype"

/**
 * 設計根拠コンテナが「何について」表示するか。
 * - node … 選択中のノード（ページの左右のコンテナ）
 * - link … 選択中のノードを起点とする状態遷移リンク（リンク線の下のコンテナ）
 * - overlay … 選択中のノードを起点とするオーバレイ（緑の破線のリンクの下のコンテナ）
 * 表示対象の種類を増やすときは、ここに kind を足して resolveRationaleTargets とセクションを対応させる。
 */
export type RationaleTarget =
    | { kind: "node"; node: LayerNode }
    | { kind: "link"; node: LayerNode; transition: ScreenTransition }
    | { kind: "overlay"; node: LayerNode; overlay: Overlay }

/**
 * 選択状態から表示対象を決める（デザイン／プロトタイプのモードにはよらない）。
 * ノードを選んでいれば、そのノードの左右のコンテナに加えて、
 * そのノードを起点とするリンク（画面遷移かオーバレイ）があれば、そのリンクのコンテナも出す。
 */
export function resolveRationaleTargets(
    selectedNode: LayerNode | null,
    transition: ScreenTransition | null,
    overlay: Overlay | null = null,
): RationaleTarget[] {
    if (!selectedNode) return []
    const targets: RationaleTarget[] = [{ kind: "node", node: selectedNode }]
    if (transition) targets.push({ kind: "link", node: selectedNode, transition })
    if (overlay) targets.push({ kind: "overlay", node: selectedNode, overlay })
    return targets
}

/** 表示対象の key（同じ種類・同じノードなら同じ。描き分けに使う） */
export function rationaleTargetKey(target: RationaleTarget): string {
    if (target.kind === "overlay") return `overlay:${target.overlay.id}`
    return `${target.kind}:${target.node.id}`
}
