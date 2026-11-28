import type {
    AttemptMetrics,
    LogTarget,
    OperationEvent,
    OperationEventType,
    RegionMetrics,
} from "../entities/Experiment"
import { GESTURE_GAP_MS } from "../entities/Experiment"

/** 連続して発生する操作（ひとまとまりにまとめる） */
export type ContinuousKind = "scroll" | "pan" | "zoom"

/**
 * 記録した生のサンプル。t は epoch ミリ秒。
 * - continuous: scroll イベント 1 回、onPan / onZoom の呼び出し 1 回
 * - discrete:   クリック・選択・ドロワー開閉など、それ自体が 1 回の操作
 */
export type RawSample =
    | {
          kind: ContinuousKind
          t: number
          region: string | null
          /** scroll / pan の移動量（px）。zoom は 0 */
          dx: number
          dy: number
          /** zoom の倍率（1 回分）。scroll / pan は省略 */
          factor?: number
          /** scroll 後の位置（scroll のみ） */
          scrollLeft?: number
          scrollTop?: number
      }
    | {
          kind: "discrete"
          t: number
          type: Exclude<OperationEventType, ContinuousKind>
          region: string | null
          target: LogTarget | null
          detail: Record<string, unknown> | null
      }

type Gesture = {
    kind: ContinuousKind
    region: string | null
    start: number
    last: number
    eventCount: number
    dx: number
    dy: number
    distance: number
    factor: number
    scrollLeft?: number
    scrollTop?: number
}

type Aggregated = {
    events: OperationEvent[]
    metrics: AttemptMetrics
}

const emptyRegion = (): RegionMetrics => ({ scroll: 0, scrollEvents: 0, scrollDistance: 0, pan: 0, zoom: 0, click: 0 })

const round = (n: number, digits = 2) => {
    const p = 10 ** digits
    return Math.round(n * p) / p
}

/**
 * 1 問分の生サンプルを、DB に保存するイベント列と集計値にまとめる。
 *
 * - 同じ種類・同じ領域のサンプルが gapMs 未満の間隔で続いたら、1 回の操作（ひとまとまり）にする。
 *   別の領域のサンプルが間に挟まっても、それぞれの領域のまとまりは途切れない。
 * - スクロールの移動量は |dx| + |dy| を合計する。
 * - イベントは発生時刻（まとまりは開始時刻）の順に並べ、seq を振る。
 */
export function aggregateSamples(
    samples: readonly RawSample[],
    attemptStartMs: number,
    gapMs: number = GESTURE_GAP_MS,
): Aggregated {
    const sorted = [...samples].sort((a, b) => a.t - b.t)

    const open = new Map<string, Gesture>()
    const gestures: Gesture[] = []
    const discretes: Extract<RawSample, { kind: "discrete" }>[] = []

    for (const s of sorted) {
        if (s.kind === "discrete") {
            discretes.push(s)
            continue
        }
        const key = `${s.kind}\u0000${s.region ?? ""}`
        let g = open.get(key)
        if (!g || s.t - g.last >= gapMs) {
            g = {
                kind: s.kind,
                region: s.region,
                start: s.t,
                last: s.t,
                eventCount: 0,
                dx: 0,
                dy: 0,
                distance: 0,
                factor: 1,
            }
            open.set(key, g)
            gestures.push(g)
        }
        g.last = s.t
        g.eventCount += 1
        g.dx += s.dx
        g.dy += s.dy
        g.distance += Math.abs(s.dx) + Math.abs(s.dy)
        if (s.factor !== undefined) g.factor *= s.factor
        if (s.scrollLeft !== undefined) g.scrollLeft = s.scrollLeft
        if (s.scrollTop !== undefined) g.scrollTop = s.scrollTop
    }

    // ---- イベント列 ----
    type Draft = Omit<OperationEvent, "seq">
    const drafts: Draft[] = []
    for (const g of gestures) {
        const detail: Record<string, unknown> = {
            eventCount: g.eventCount,
            durationMs: g.last - g.start,
        }
        if (g.kind === "zoom") {
            detail.factor = round(g.factor, 4)
        } else {
            detail.dx = round(g.dx)
            detail.dy = round(g.dy)
            detail.distance = round(g.distance)
        }
        if (g.scrollLeft !== undefined) detail.scrollLeft = round(g.scrollLeft)
        if (g.scrollTop !== undefined) detail.scrollTop = round(g.scrollTop)
        drafts.push({
            type: g.kind,
            occurredAt: new Date(g.start).toISOString(),
            elapsedMs: Math.max(0, g.start - attemptStartMs),
            region: g.region,
            target: null,
            detail,
        })
    }
    for (const d of discretes) {
        drafts.push({
            type: d.type,
            occurredAt: new Date(d.t).toISOString(),
            elapsedMs: Math.max(0, d.t - attemptStartMs),
            region: d.region,
            target: d.target,
            detail: d.detail,
        })
    }
    // 同じ時刻なら元の順（まとまり → 単発）を保つ
    const events: OperationEvent[] = drafts
        .map((d, i) => ({ d, i }))
        .sort((a, b) => a.d.elapsedMs - b.d.elapsedMs || Date.parse(a.d.occurredAt) - Date.parse(b.d.occurredAt) || a.i - b.i)
        .map(({ d }, seq) => ({ seq, ...d }))

    // ---- 集計 ----
    const metrics: AttemptMetrics = {
        scrollCount: 0,
        scrollEventCount: 0,
        scrollDistance: 0,
        panCount: 0,
        zoomCount: 0,
        clickCount: 0,
        selectCount: 0,
        byRegion: {},
    }
    const regionOf = (region: string | null) => {
        const key = region ?? "unknown"
        return (metrics.byRegion[key] ??= emptyRegion())
    }
    for (const g of gestures) {
        const r = regionOf(g.region)
        if (g.kind === "scroll") {
            metrics.scrollCount += 1
            metrics.scrollEventCount += g.eventCount
            metrics.scrollDistance += g.distance
            r.scroll += 1
            r.scrollEvents += g.eventCount
            r.scrollDistance = round(r.scrollDistance + g.distance)
        } else if (g.kind === "pan") {
            metrics.panCount += 1
            r.pan += 1
        } else {
            metrics.zoomCount += 1
            r.zoom += 1
        }
    }
    for (const d of discretes) {
        if (d.type === "click") {
            metrics.clickCount += 1
            regionOf(d.region).click += 1
        } else if (d.type === "select") {
            metrics.selectCount += 1
        }
    }
    metrics.scrollDistance = round(metrics.scrollDistance)

    return { events, metrics }
}
