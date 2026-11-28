import type { Measurement, MeasurementAxis } from '../entities/Measurement'
import type { RationalePayload } from '../entities/Rationale'

/** payload の中でメジャーを持つキー */
export const MEASUREMENTS_KEY = 'measurements'

type Rect = { x: number; y: number; width: number; height: number }
type Point = { x: number; y: number }

const isAxis = (v: unknown): v is MeasurementAxis => v === 'horizontal' || v === 'vertical'

/**
 * payload にメジャーを入れる（空なら外す）。
 * メジャーは記録項目の値（RationaleFieldValue）とは別の形なので、ここでだけ型を広げて入れる
 */
export function withMeasurements(payload: RationalePayload, measurements: readonly Measurement[]): RationalePayload {
    const { [MEASUREMENTS_KEY]: _omit, ...rest } = payload
    void _omit
    if (measurements.length === 0) return rest
    return { ...rest, [MEASUREMENTS_KEY]: measurements as unknown as RationalePayload[string] }
}

/** payload からメジャーを取り出す（形が違うものは捨てる） */
export function measurementsOf(payload: RationalePayload | Record<string, unknown> | null | undefined): Measurement[] {
    const raw = payload?.[MEASUREMENTS_KEY]
    if (!Array.isArray(raw)) return []
    const result: Measurement[] = []
    for (const item of raw as unknown[]) {
        if (typeof item !== 'object' || item === null) continue
        const m = item as Record<string, unknown>
        if (typeof m.id !== 'string' || typeof m.fromLayerNodeId !== 'string' || m.fromLayerNodeId === '') continue
        if (!isAxis(m.axis)) continue
        const to = typeof m.toLayerNodeId === 'string' && m.toLayerNodeId !== '' ? m.toLayerNodeId : null
        // 同じレイヤー同士は「大きさ」として扱う
        result.push({ id: m.id, fromLayerNodeId: m.fromLayerNodeId, toLayerNodeId: to === m.fromLayerNodeId ? null : to, axis: m.axis })
    }
    return result
}

/** 線の端の補助線（測る位置が要素の外にあるとき、要素の端から線までを点線でつなぐ） */
export type MeasurementGuide = { from: Point; to: Point }

export type MeasurementGeometry = {
    /** 測る線の両端 */
    start: Point
    end: Point
    /** 距離（px） */
    value: number
    guides: MeasurementGuide[]
}

/** 向きに沿った区間 [p, p + ps] と、それに直交する区間 [q, q + qs] に直したもの */
type Span = { p: number; ps: number; q: number; qs: number }

const toSpan = (r: Rect, axis: MeasurementAxis): Span =>
    axis === 'horizontal' ? { p: r.x, ps: r.width, q: r.y, qs: r.height } : { p: r.y, ps: r.height, q: r.x, qs: r.width }

const toPoint = (p: number, q: number, axis: MeasurementAxis): Point => (axis === 'horizontal' ? { x: p, y: q } : { x: q, y: p })

const center = (s: Span) => s.q + s.qs / 2

/** 線の位置 q が要素の外なら、要素の端（p の位置）から線まで補助線を引く */
function guideFor(box: Span, p: number, q: number, axis: MeasurementAxis): MeasurementGuide[] {
    if (q >= box.q && q <= box.q + box.qs) return []
    const nearest = q < box.q ? box.q : box.q + box.qs
    return [{ from: toPoint(p, nearest, axis), to: toPoint(p, q, axis) }]
}

/**
 * メジャーの線の位置と値（Figma の距離表示にならう）。
 * - 終点なし … 起点のレイヤーの幅（横）・高さ（縦）
 * - 離れている … 向かい合う端どうしの間隔（余白）
 * - 重なっている・内側にある … 始まりの端どうしの距離（同じなら終わりの端どうし。内側の余白）
 * 線は、2 つの要素が直交方向に重なっていればその重なりの中央、なければ起点の中央を通す。
 */
export function measurementGeometry(from: Rect, to: Rect | null, axis: MeasurementAxis): MeasurementGeometry {
    const a = toSpan(from, axis)
    if (!to) {
        const q = center(a)
        return { start: toPoint(a.p, q, axis), end: toPoint(a.p + a.ps, q, axis), value: a.ps, guides: [] }
    }
    const b = toSpan(to, axis)
    const aEnd = a.p + a.ps
    const bEnd = b.p + b.ps

    // 線を通す位置（直交方向）
    const lo = Math.max(a.q, b.q)
    const hi = Math.min(a.q + a.qs, b.q + b.qs)
    let q: number
    let p1: number
    let p2: number
    let box1: Span
    let box2: Span

    if (aEnd <= b.p || bEnd <= a.p) {
        // 離れている: 向かい合う端どうし
        const [first, second] = aEnd <= b.p ? [a, b] : [b, a]
        p1 = first.p + first.ps
        p2 = second.p
        box1 = first
        box2 = second
        q = lo <= hi ? (lo + hi) / 2 : center(a)
    } else {
        // 重なっている: 始まりの端どうし（同じなら終わりの端どうし）。線は小さいほうの中央
        const inner = a.ps * a.qs <= b.ps * b.qs ? a : b
        q = lo <= hi ? (lo + hi) / 2 : center(inner)
        if (a.p !== b.p) {
            const [first, second] = a.p < b.p ? [a, b] : [b, a]
            p1 = first.p
            p2 = second.p
            box1 = first
            box2 = second
        } else {
            const [first, second] = aEnd < bEnd ? [a, b] : [b, a]
            p1 = first.p + first.ps
            p2 = second.p + second.ps
            box1 = first
            box2 = second
        }
    }

    return {
        start: toPoint(p1, q, axis),
        end: toPoint(p2, q, axis),
        value: Math.abs(p2 - p1),
        guides: [...guideFor(box1, p1, q, axis), ...guideFor(box2, p2, q, axis)],
    }
}

/** 表示する値（小数は 1 桁まで。整数ならそのまま） */
export function formatMeasurement(value: number): string {
    const rounded = Math.round(value * 10) / 10
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}
