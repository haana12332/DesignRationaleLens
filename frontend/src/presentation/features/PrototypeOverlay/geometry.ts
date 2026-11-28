import type { GuiElement } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"
import type { Overlay } from "@/domain/overlay"
import type { ScreenTransition } from "@/domain/prototype"
import type { LocalBboxMap } from "@/presentation/hooks/useLayerBBoxes"

export type Rect = { x: number; y: number; width: number; height: number }
export type Point = { x: number; y: number }

/** 遷移元 → 遷移先の矢印の形（3 次ベジェ曲線） */
export type ConnectorGeometry = {
    path: string
    start: Point
    end: Point
    c1: Point
    c2: Point
    /** 矢印の向き（ラジアン） */
    angle: number
}

/** レイヤーのワールド座標 bbox。計測できていなければ null */
export function worldRect(nodeId: string, nodes: readonly LayerNode[], elements: readonly GuiElement[], bboxes: LocalBboxMap): Rect | null {
    const node = nodes.find((n) => n.id === nodeId)
    const local = bboxes.get(nodeId)
    const element = node && elements.find((e) => e.id === node.svgId)
    if (!local || !element) return null
    return { x: element.x + local.x, y: element.y + local.y, width: local.width, height: local.height }
}

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), Math.max(min, max))

/**
 * 遷移元 → 遷移先の矢印（3 次ベジェ曲線）を作る。
 * 遷移先が右にあれば右辺から左辺へ、左にあれば左辺から右辺へ、
 * 横に重なっているとき（同じページ内など）は右側へ回り込む。
 */
export function connectorGeometry(from: Rect, to: Rect): ConnectorGeometry {
    const sy = from.y + from.height / 2
    const ey = clamp(sy, to.y + 12, to.y + to.height - 12)
    let start: Point
    let end: Point
    let c1x: number
    let c2x: number

    if (to.x >= from.x + from.width) {
        start = { x: from.x + from.width, y: sy }
        end = { x: to.x, y: ey }
        const k = Math.max(40, (end.x - start.x) / 2)
        c1x = start.x + k
        c2x = end.x - k
    } else if (to.x + to.width <= from.x) {
        start = { x: from.x, y: sy }
        end = { x: to.x + to.width, y: ey }
        const k = Math.max(40, (start.x - end.x) / 2)
        c1x = start.x - k
        c2x = end.x + k
    } else {
        start = { x: from.x + from.width, y: sy }
        end = { x: to.x + to.width, y: to.y + Math.min(to.height / 2, 24) }
        const right = Math.max(start.x, end.x) + 60
        c1x = right
        c2x = right
    }

    const c1 = { x: c1x, y: start.y }
    const c2 = { x: c2x, y: end.y }
    const path = `M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`
    // 矢印の向き = 2 つ目の制御点 → 終点
    const angle = Math.atan2(0, end.x - c2x || 1)
    return { path, start, end, c1, c2, angle }
}

/** 曲線上の点（t = 0 で始点、1 で終点） */
export function pointOnConnector(g: ConnectorGeometry, t: number): Point {
    const u = 1 - t
    const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t
    return {
        x: a * g.start.x + b * g.c1.x + c * g.c2.x + d * g.end.x,
        y: a * g.start.y + b * g.c1.y + c * g.c2.y + d * g.end.y,
    }
}

/** 画面遷移の起点（ホットスポット）と矢印。遷移先がない（戻る等）ときは connector が null */
export function transitionGeometry(
    transition: ScreenTransition,
    nodes: readonly LayerNode[],
    elements: readonly GuiElement[],
    bboxes: LocalBboxMap,
): { from: Rect; connector: ConnectorGeometry | null } | null {
    const from = worldRect(transition.sourceLayerNodeId, nodes, elements, bboxes)
    if (!from) return null

    let to: Rect | null = null
    if (transition.action === "navigate") {
        const dest = elements.find((e) => e.id === transition.destinationArtifactId)
        to = dest ? { x: dest.x, y: dest.y, width: dest.width, height: dest.height } : null
    } else if (transition.action === "scroll_to" && transition.destinationLayerNodeId) {
        to = worldRect(transition.destinationLayerNodeId, nodes, elements, bboxes)
    }
    return { from, connector: to && connectorGeometry(from, to) }
}

/** オーバレイの起点（ホットスポット）と、重ねる UI（成果物）への矢印。起点がない（システムイベント）ときは null */
export function overlayGeometry(
    overlay: Overlay,
    nodes: readonly LayerNode[],
    elements: readonly GuiElement[],
    bboxes: LocalBboxMap,
): { from: Rect; connector: ConnectorGeometry | null } | null {
    if (!overlay.sourceLayerNodeId) return null
    const from = worldRect(overlay.sourceLayerNodeId, nodes, elements, bboxes)
    if (!from) return null
    const ui = elements.find((e) => e.id === overlay.overlayArtifactId)
    const to = ui ? { x: ui.x, y: ui.y, width: ui.width, height: ui.height } : null
    return { from, connector: to && connectorGeometry(from, to) }
}
