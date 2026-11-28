import type { Measurement } from "@/domain/designDecision"
import { formatMeasurement, measurementGeometry } from "@/domain/designDecision"
import type { GuiElement } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"
import { worldRect } from "@/presentation/features/PrototypeOverlay"
import type { LocalBboxMap } from "@/presentation/hooks/useLayerBBoxes"

/** メジャーの色（目立つオレンジ） */
const MEASUREMENT_COLOR = "#ff6d00"

type Props = {
    measurements: readonly Measurement[]
    elements: readonly GuiElement[]
    layerNodes: readonly LayerNode[]
    layerBBoxes: LocalBboxMap
    /** キャンバスの倍率（線・文字を画面上で一定の大きさにする） */
    zoom: number
}

/**
 * メジャーをキャンバス（ワールド座標）に描く。
 * 測る要素をオレンジの枠で囲み、その間に両端に印の付いた線と、距離（px）のラベルを出す。
 */
export function MeasurementLayer({ measurements, elements, layerNodes, layerBBoxes, zoom }: Props) {
    if (measurements.length === 0) return null
    const px = (n: number) => n / zoom

    return (
        <g data-measurements pointerEvents="none">
            {measurements.map((m) => {
                const from = worldRect(m.fromLayerNodeId, layerNodes, elements, layerBBoxes)
                const to = m.toLayerNodeId ? worldRect(m.toLayerNodeId, layerNodes, elements, layerBBoxes) : null
                // レイヤーが消えていたら出さない
                if (!from || (m.toLayerNodeId && !to)) return null
                const g = measurementGeometry(from, to, m.axis)
                const horizontal = m.axis === "horizontal"
                const tick = px(5)
                const label = formatMeasurement(g.value)
                const labelW = px(10 + label.length * 7)
                const labelH = px(18)
                const mid = { x: (g.start.x + g.end.x) / 2, y: (g.start.y + g.end.y) / 2 }
                // ラベルは線の外側（横なら下、縦なら右）に出して、線と重ならないようにする
                const labelX = horizontal ? mid.x - labelW / 2 : mid.x + px(6)
                const labelY = horizontal ? mid.y + px(6) : mid.y - labelH / 2

                return (
                    <g key={m.id} data-measurement={m.id}>
                        {[from, to].map((r, i) =>
                            r ? (
                                <rect
                                    key={i}
                                    x={r.x} y={r.y} width={r.width} height={r.height}
                                    // 塗らない（大きな要素を測るとき、GUI が見えにくくならないように）
                                    fill="none"
                                    stroke={MEASUREMENT_COLOR}
                                    strokeWidth={1}
                                    vectorEffect="non-scaling-stroke"
                                />
                            ) : null,
                        )}
                        {g.guides.map((guide, i) => (
                            <line
                                key={`guide-${i}`}
                                x1={guide.from.x} y1={guide.from.y} x2={guide.to.x} y2={guide.to.y}
                                stroke={MEASUREMENT_COLOR}
                                strokeWidth={1}
                                strokeDasharray="4 3"
                                vectorEffect="non-scaling-stroke"
                            />
                        ))}
                        <line
                            x1={g.start.x} y1={g.start.y} x2={g.end.x} y2={g.end.y}
                            stroke={MEASUREMENT_COLOR}
                            strokeWidth={2}
                            vectorEffect="non-scaling-stroke"
                        />
                        {/* 両端の印 */}
                        {[g.start, g.end].map((p, i) => (
                            <line
                                key={`tick-${i}`}
                                x1={horizontal ? p.x : p.x - tick} y1={horizontal ? p.y - tick : p.y}
                                x2={horizontal ? p.x : p.x + tick} y2={horizontal ? p.y + tick : p.y}
                                stroke={MEASUREMENT_COLOR}
                                strokeWidth={2}
                                vectorEffect="non-scaling-stroke"
                            />
                        ))}
                        <rect x={labelX} y={labelY} width={labelW} height={labelH} rx={px(4)} fill={MEASUREMENT_COLOR} />
                        <text
                            x={labelX + labelW / 2}
                            y={labelY + labelH / 2}
                            fontSize={px(12)}
                            fontWeight={700}
                            fill="#ffffff"
                            textAnchor="middle"
                            dominantBaseline="central"
                        >
                            {label}
                        </text>
                    </g>
                )
            })}
        </g>
    )
}
