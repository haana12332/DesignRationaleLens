import type { GuiElement } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"
import type { PrototypeState } from "@/domain/prototype"
import { getPageSettings, resolveViewportSize } from "@/domain/prototype"
import type { LocalBboxMap } from "@/presentation/hooks/useLayerBBoxes"
import { overlayGeometry, transitionGeometry, worldRect } from "./geometry"
import * as styles from "./PrototypeOverlay.css"
import { OVERLAY_COLOR, SCROLL_COLOR } from "./PrototypeOverlay.css"

type Props = {
    elements: readonly GuiElement[]
    layerNodes: readonly LayerNode[]
    layerBBoxes: LocalBboxMap
    prototype: PrototypeState
    selectedLayerNodeId: string | null
    zoom: number
    /** リンク線がクリックされたとき（起点レイヤーの id を渡す） */
    onSelectTransition?: (sourceLayerNodeId: string) => void
    /**
     * edit … プロトタイプモード（すべてのリンク・表示枠・スクロールの印）
     * review … 構造型で設計根拠を見ているとき。選択中のノードを起点とするリンクの矢印だけを描き、
     *          ほかのリンクの起点には ↗ の印だけを付ける（押すとそのリンクの設計根拠が出ることを知らせる）
     */
    variant?: "edit" | "review"
}

/** スクロールするコンポーネントの印 */
const SCROLL_TAG = { vertical: "↕ 縦", horizontal: "↔ 横", both: "✥ 縦横" } as const

function arrowHeadPoints(end: { x: number; y: number }, angle: number, size: number): string {
    const back = { x: end.x - Math.cos(angle) * size, y: end.y - Math.sin(angle) * size }
    const nx = -Math.sin(angle) * size * 0.6
    const ny = Math.cos(angle) * size * 0.6
    return `${end.x},${end.y} ${back.x + nx},${back.y + ny} ${back.x - nx},${back.y - ny}`
}

/**
 * プロトタイプモードでキャンバスに重ねる表示（Canvas のワールド座標グループ内に描画される）。
 * - 画面遷移が付いたレイヤー（ホットスポット）と、遷移先への矢印
 * - オーバレイが付いたレイヤーと、重ねる UI への緑の破線の矢印
 * - プレビュー時の表示枠（赤い破線）と、スクロール時に固定されるレイヤー（紫の破線）
 */
export function PrototypeOverlay({
    elements, layerNodes, layerBBoxes, prototype, selectedLayerNodeId, zoom, onSelectTransition, variant = "edit",
}: Props) {
    const px = (n: number) => n / zoom // スクリーン上で一定の大きさにする
    const selectedNode = layerNodes.find((n) => n.id === selectedLayerNodeId)
    const review = variant === "review"

    /** review で、選んでいないリンクの起点に付ける ↗ の印 */
    const linkMark = (key: string, from: { x: number; y: number; width: number }, sourceLayerNodeId: string | null, color: string) => (
        <g key={key} data-link-mark={sourceLayerNodeId ?? ""} pointerEvents="none">
            <rect x={from.x + from.width - px(16)} y={from.y - px(8)} width={px(16)} height={px(16)} rx={px(8)} fill={color} />
            <text className={styles.tagText} x={from.x + from.width - px(8)} y={from.y + px(4)} fontSize={px(10)} textAnchor="middle">
                ↗
            </text>
        </g>
    )

    return (
        <g>
            {/* 表示枠と固定レイヤー（プロトタイプモードだけ） */}
            {!review && elements.map((element) => {
                const settings = getPageSettings(prototype, element.id)
                const viewport = resolveViewportSize(settings, element)
                const hasFrame = settings.viewportWidth !== null || settings.viewportHeight !== null
                return (
                    <g key={`page-${element.id}`}>
                        {settings.fixedLayerNodeIds.map((id) => {
                            const r = worldRect(id, layerNodes, elements, layerBBoxes)
                            return r && <rect key={`fixed-${id}`} className={styles.fixedLayer} {...r} />
                        })}
                        {/* 端に来たら止まるレイヤー（紫の破線と、止まる端の印） */}
                        {(settings.stickyLayers ?? []).map(({ layerNodeId, edge }) => {
                            const r = worldRect(layerNodeId, layerNodes, elements, layerBBoxes)
                            if (!r) return null
                            return (
                                <g key={`sticky-${layerNodeId}`} data-sticky-mark={edge}>
                                    <rect className={styles.fixedLayer} {...r} />
                                    <rect x={r.x} y={r.y - px(18)} width={px(88)} height={px(16)} rx={px(3)} fill="#9747ff" />
                                    <text className={styles.tagText} x={r.x + px(44)} y={r.y - px(6.5)} fontSize={px(10)} textAnchor="middle">
                                        {edge === "bottom" ? "⤓ 下端で固定" : "⤒ 上端で固定"}
                                    </text>
                                </g>
                            )
                        })}
                        {/* それだけでスクロールするコンポーネント（オレンジの破線と、向きの印） */}
                        {(settings.scrollLayers ?? []).map(({ layerNodeId, direction }) => {
                            const r = worldRect(layerNodeId, layerNodes, elements, layerBBoxes)
                            if (!r) return null
                            const tag = SCROLL_TAG[direction]
                            return (
                                <g key={`scroll-${layerNodeId}`} data-scroll-mark={direction}>
                                    <rect className={styles.scrollLayer} {...r} />
                                    <rect x={r.x} y={r.y - px(18)} width={px(56)} height={px(16)} rx={px(3)} fill={SCROLL_COLOR} />
                                    <text className={styles.tagText} x={r.x + px(28)} y={r.y - px(6.5)} fontSize={px(10)} textAnchor="middle">
                                        {tag}
                                    </text>
                                </g>
                            )
                        })}
                        {hasFrame && (
                            <>
                                <rect
                                    className={styles.viewportFrame}
                                    x={element.x} y={element.y}
                                    width={viewport.width} height={viewport.height}
                                />
                                <rect
                                    x={element.x + viewport.width - px(64)} y={element.y + viewport.height}
                                    width={px(64)} height={px(16)} rx={px(3)} fill="#f24e1e"
                                />
                                <text
                                    className={styles.tagText}
                                    x={element.x + viewport.width - px(32)} y={element.y + viewport.height + px(11.5)}
                                    fontSize={px(10)} textAnchor="middle"
                                >
                                    {Math.round(viewport.width)}×{Math.round(viewport.height)}
                                </text>
                            </>
                        )}
                    </g>
                )
            })}

            {/* オーバレイ：起点と、重ねる UI への矢印 */}
            {prototype.overlays.map((overlay) => {
                const g = overlayGeometry(overlay, layerNodes, elements, layerBBoxes)
                if (!g) return null
                const { from, connector } = g
                const isSelected = overlay.sourceLayerNodeId === selectedLayerNodeId
                if (review && !isSelected) return linkMark(`ov-mark-${overlay.id}`, from, overlay.sourceLayerNodeId, OVERLAY_COLOR)
                const sourceNode = layerNodes.find((n) => n.id === overlay.sourceLayerNodeId)
                const dimmed = selectedNode !== undefined && sourceNode?.svgId !== selectedNode.svgId
                return (
                    <g key={`ov-${overlay.id}`} opacity={dimmed ? 0.45 : 1} data-overlay-link={overlay.id}>
                        <rect className={`${styles.hotspot} ${isSelected ? styles.hotspotSelected : ""}`} {...from} />
                        {connector && (
                            <>
                                <path
                                    className={`${styles.connector} ${styles.connectorOverlay} ${isSelected ? styles.connectorSelected : ""}`}
                                    d={connector.path}
                                />
                                {!review && onSelectTransition && overlay.sourceLayerNodeId && (
                                    <path
                                        className={styles.connectorHit}
                                        d={connector.path}
                                        data-link-source={overlay.sourceLayerNodeId}
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onPointerUp={(e) => e.stopPropagation()}
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            if (overlay.sourceLayerNodeId) onSelectTransition(overlay.sourceLayerNodeId)
                                        }}
                                    >
                                        <title>クリックでこのリンクを選択</title>
                                    </path>
                                )}
                                <circle cx={connector.start.x} cy={connector.start.y} r={px(3.5)} className={`${styles.arrowHead} ${styles.arrowHeadOverlay}`} />
                                <polygon
                                    className={`${styles.arrowHead} ${styles.arrowHeadOverlay}`}
                                    points={arrowHeadPoints(connector.end, connector.angle, px(9))}
                                />
                            </>
                        )}
                        <rect
                            x={from.x + from.width - px(64)} y={from.y - px(18)}
                            width={px(64)} height={px(16)} rx={px(3)} fill={OVERLAY_COLOR}
                        />
                        <text
                            className={styles.tagText}
                            x={from.x + from.width - px(32)} y={from.y - px(6.5)}
                            fontSize={px(10)} textAnchor="middle"
                        >
                            オーバレイ
                        </text>
                    </g>
                )
            })}

            {/* 画面遷移：ホットスポットと矢印 */}
            {prototype.screenTransitions.map((transition) => {
                const g = transitionGeometry(transition, layerNodes, elements, layerBBoxes)
                if (!g) return null
                const { from, connector: geometry } = g

                const isSelected = transition.sourceLayerNodeId === selectedLayerNodeId
                if (review && !isSelected) return linkMark(`st-mark-${transition.sourceLayerNodeId}`, from, transition.sourceLayerNodeId, "#18a0fb")
                // 選択中のページに属さない矢印は薄くして、今見ているページの遷移を目立たせる
                const sourceNode = layerNodes.find((n) => n.id === transition.sourceLayerNodeId)
                const dimmed = selectedNode !== undefined && sourceNode?.svgId !== selectedNode.svgId

                const connectorClass = `${styles.connector} ${transition.action === "scroll_to" ? styles.connectorScroll : ""}`

                return (
                    <g key={`st-${transition.sourceLayerNodeId}`} opacity={dimmed ? 0.45 : 1}>
                        <rect className={`${styles.hotspot} ${isSelected ? styles.hotspotSelected : ""}`} {...from} />
                        {geometry && (
                            <>
                                <path className={`${connectorClass} ${isSelected ? styles.connectorSelected : ""}`} d={geometry.path} />
                                {/* クリック判定用の太い透明な線。押すとこのリンクを選択する */}
                                {!review && onSelectTransition && (
                                    <path
                                        className={styles.connectorHit}
                                        d={geometry.path}
                                        data-link-source={transition.sourceLayerNodeId}
                                        // キャンバスのパン・選択処理に渡さない
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onPointerUp={(e) => e.stopPropagation()}
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            onSelectTransition(transition.sourceLayerNodeId)
                                        }}
                                    >
                                        <title>クリックでこのリンクを選択</title>
                                    </path>
                                )}
                                <circle cx={geometry.start.x} cy={geometry.start.y} r={px(3.5)} className={styles.arrowHead} />
                                <polygon className={styles.arrowHead} points={arrowHeadPoints(geometry.end, geometry.angle, px(9))} />
                            </>
                        )}
                        {transition.action === "back" && (
                            <>
                                <rect
                                    x={from.x + from.width - px(40)} y={from.y - px(18)}
                                    width={px(40)} height={px(16)} rx={px(3)} fill="#18a0fb"
                                />
                                <text
                                    className={styles.tagText}
                                    x={from.x + from.width - px(20)} y={from.y - px(6.5)}
                                    fontSize={px(10)} textAnchor="middle"
                                >
                                    ← 戻る
                                </text>
                            </>
                        )}
                    </g>
                )
            })}
        </g>
    )
}
