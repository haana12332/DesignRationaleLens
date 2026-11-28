import { useCallback, useMemo, useState } from "react"
import type { ReactNode } from "react"

import type { Measurement } from "@/domain/designDecision"
import type { GuiElement } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"
import { pageLayerOptions } from "@/presentation/features/PrototypePanel/options"
import type { LocalBboxMap } from "@/presentation/hooks/useLayerBBoxes"

import { MeasurementContext } from "./MeasurementContext"
import type { MeasurementContextValue } from "./MeasurementContext"
import { MeasurementLayer } from "./MeasurementLayer"

type Props = {
    /** 設計根拠の対象のレイヤー（新しいメジャーの起点・選べるレイヤーのページを決める） */
    node: LayerNode
    elements: readonly GuiElement[]
    layerNodes: readonly LayerNode[]
    layerBBoxes: LocalBboxMap
    zoom: number
    children: ReactNode
}

/**
 * 設計根拠のコンテナを包み、メジャーをキャンバスに描く。
 * - レビュー者が設計根拠にホバーしている間、その設計根拠のメジャーを出す
 * - 研究者が設計根拠を編集している間、編集中のメジャーを出し続ける
 */
export function MeasurementScope({ node, elements, layerNodes, layerBBoxes, zoom, children }: Props) {
    const [shown, setShown] = useState<ReadonlyMap<string, readonly Measurement[]>>(new Map())

    const show = useCallback((owner: string, measurements: readonly Measurement[] | null) => {
        setShown((prev) => {
            if (!measurements || measurements.length === 0) {
                if (!prev.has(owner)) return prev
                const next = new Map(prev)
                next.delete(owner)
                return next
            }
            return new Map(prev).set(owner, measurements)
        })
    }, [])

    const value = useMemo<MeasurementContextValue>(
        () => ({ layerOptions: pageLayerOptions(layerNodes, node.svgId), defaultFromId: node.id, show }),
        [layerNodes, node.svgId, node.id, show],
    )

    const measurements = [...shown.values()].flat()

    return (
        <MeasurementContext.Provider value={value}>
            {children}
            {/* コンテナより手前に描く（キャンバスの GUI の上に重なる） */}
            <MeasurementLayer
                measurements={measurements}
                elements={elements}
                layerNodes={layerNodes}
                layerBBoxes={layerBBoxes}
                zoom={zoom}
            />
        </MeasurementContext.Provider>
    )
}
