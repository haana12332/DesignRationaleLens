import type { LayerNode } from "@/domain/layerTree"
import type { Overlay } from "@/domain/overlay"
import type { ScreenTransition } from "@/domain/prototype"

/**
 * 設計根拠コンテナが「何について」表示するか。
 * - node … デザインモード：選択中のノード
 * - link … プロトタイプモード：選択中のノードに付いた状態遷移リンク
 * - overlay … プロトタイプモード：選択中のノードに付いたオーバレイ（緑の破線のリンク）
 * 表示対象の種類を増やすときは、ここに kind を足して resolveRationaleTarget とセクションを対応させる。
 */
export type RationaleTarget =
    | { kind: "node"; node: LayerNode }
    | { kind: "link"; node: LayerNode; transition: ScreenTransition }
    | { kind: "overlay"; node: LayerNode; overlay: Overlay }

export type RationaleMode = "design" | "prototype"

/** モードと選択状態から表示対象を決める。表示するものがなければ null */
export function resolveRationaleTarget(
    mode: RationaleMode,
    selectedNode: LayerNode | null,
    transition: ScreenTransition | null,
    overlay: Overlay | null = null,
): RationaleTarget | null {
    if (!selectedNode) return null
    if (mode === "design") return { kind: "node", node: selectedNode }
    // プロトタイプモードはリンク（画面遷移かオーバレイ）だけが対象。リンクのないノードでは何も出さない。
    // オーバレイの設計根拠もここでだけ出す（デザインモードには出さない）
    if (transition) return { kind: "link", node: selectedNode, transition }
    if (overlay) return { kind: "overlay", node: selectedNode, overlay }
    return null
}
