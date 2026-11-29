import type { GuiElement } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"
import { layerDisplayName } from "@/domain/layerTree"
import type { Overlay } from "@/domain/overlay"
import {
    APPEARANCE_LABEL,
    CONTEXT_PRESERVED_LABEL,
    DISMISS_LABEL,
    POSITION_LABEL,
    dismissTimeoutMs,
    hasDismiss,
    TRIGGER_LABEL,
} from "@/domain/overlay"

import * as styles from "../RationaleContainers.css"
import { PropertyBox } from "./PropertyView"

type Props = {
    node: LayerNode
    overlay: Overlay
    elements: GuiElement[]
    layerNodes: LayerNode[]
}

/** プロトタイプモード：オーバレイのリンクの概要（起点・重ねる UI と、4 つの属性の値） */
export function OverlaySummary({ node, overlay, elements, layerNodes }: Props) {
    const ui = elements.find((e) => e.id === overlay.overlayArtifactId)
    const closeLayer = layerNodes.find((n) => n.id === overlay.closeLayerNodeId)
    const timeoutMs = dismissTimeoutMs(overlay)

    return (
        <dl className={styles.fields} data-overlay-summary={overlay.id}>
            <dt>起点</dt>
            <dd>{layerDisplayName(node.figmaId)}</dd>
            <dt>重ねる UI</dt>
            <dd>{ui?.name ?? (overlay.name || "（未設定）")}</dd>
            <dt>トリガー</dt>
            <dd className={styles.boxes}>
                <PropertyBox>{TRIGGER_LABEL[overlay.trigger.type]}</PropertyBox>
                {overlay.trigger.detail && <PropertyBox>{overlay.trigger.detail}</PropertyBox>}
            </dd>
            <dt>出現</dt>
            <dd className={styles.boxes}>
                <PropertyBox>{APPEARANCE_LABEL[overlay.appearance]}</PropertyBox>
            </dd>
            <dt>表示場所</dt>
            <dd className={styles.boxes}>
                <PropertyBox>
                    {overlay.position.type === "manual"
                        ? `${POSITION_LABEL.manual}（X ${overlay.position.x} / Y ${overlay.position.y} px）`
                        : POSITION_LABEL[overlay.position.type]}
                </PropertyBox>
            </dd>
            <dt>コンテキスト</dt>
            <dd className={styles.boxes}>
                <PropertyBox>{CONTEXT_PRESERVED_LABEL}</PropertyBox>
            </dd>
            <dt>消失</dt>
            <dd className={styles.boxes}>
                {overlay.dismiss.length === 0 && <PropertyBox>なし</PropertyBox>}
                {timeoutMs !== null && <PropertyBox prefix={DISMISS_LABEL.timeout}>{timeoutMs / 1000} 秒</PropertyBox>}
                {hasDismiss(overlay, "outside_click") && <PropertyBox>{DISMISS_LABEL.outside_click}</PropertyBox>}
                {hasDismiss(overlay, "close_button") && (
                    <PropertyBox prefix={DISMISS_LABEL.close_button}>{closeLayer ? layerDisplayName(closeLayer.figmaId) : "右上の ×"}</PropertyBox>
                )}
            </dd>
        </dl>
    )
}
