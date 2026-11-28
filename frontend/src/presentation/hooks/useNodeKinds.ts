import { useMemo } from "react"

import type { NodeKind } from "@/domain/designDecision"
import { detectNodeKinds } from "@/domain/designDecision"
import type { GuiElement } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"

/**
 * すべての層ノードの種類（フレーム・テキスト・画像…）。レイヤー名の前のアイコンと属性パネルに使う。
 * 成果物ごとに SVG を 1 回だけ解析する。成果物か層ノードが変わったときだけ計算し直す。
 */
export function useNodeKinds(elements: readonly GuiElement[], layerNodes: readonly LayerNode[]): ReadonlyMap<string, NodeKind> {
    return useMemo(() => {
        const kinds = new Map<string, NodeKind>()
        for (const element of elements) {
            const svg = element.rawSvgContent ?? element.svgContent
            const nodes = layerNodes.filter((n) => n.svgId === element.id)
            if (!svg || nodes.length === 0) continue
            detectNodeKinds(svg, nodes).forEach((kind, id) => kinds.set(id, kind))
        }
        return kinds
    }, [elements, layerNodes])
}
