import type { GuiElement } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"
import { layerDisplayName } from "@/domain/layerTree"
import type { ScreenTransition } from "@/domain/prototype"
import { ACTION_LABEL, ANIMATION_LABEL } from "@/domain/prototype"

import * as styles from "../RationaleContainers.css"

const layerNameOf = (node: LayerNode | undefined) => (node ? layerDisplayName(node.figmaId) : undefined)

type Props = {
    node: LayerNode
    transition: ScreenTransition
    elements: GuiElement[]
    layerNodes: LayerNode[]
}

/** プロトタイプモード：状態遷移リンクの概要（どこから・何をして・どこへ） */
export function LinkSummary({ node, transition, elements, layerNodes }: Props) {
    const destination =
        transition.action === "navigate"
            ? elements.find((e) => e.id === transition.destinationArtifactId)?.name ?? "（未設定）"
            : transition.action === "scroll_to"
              ? layerNameOf(layerNodes.find((n) => n.id === transition.destinationLayerNodeId)) ?? "（未設定）"
              : "直前のページ"

    return (
        <dl className={styles.fields}>
            <dt>起点</dt>
            <dd>{layerDisplayName(node.figmaId)}</dd>
            <dt>動作</dt>
            <dd>{ACTION_LABEL[transition.action]}</dd>
            <dt>遷移先</dt>
            <dd>{destination}</dd>
            {transition.action === "navigate" && (
                <>
                    <dt>アニメーション</dt>
                    <dd>{ANIMATION_LABEL[transition.animation]}</dd>
                </>
            )}
        </dl>
    )
}
