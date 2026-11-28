import { describe, expect, test } from "vitest"

import type { RawSample } from "./gestureAggregator"
import { aggregateSamples } from "./gestureAggregator"

const T0 = Date.parse("2026-11-19T10:00:00.000Z")

const scroll = (t: number, region: string | null, dx: number, dy = 0): RawSample => ({
    kind: "scroll", t: T0 + t, region, dx, dy, scrollLeft: dx, scrollTop: dy,
})
const pan = (t: number, dx: number, dy = 0): RawSample => ({ kind: "pan", t: T0 + t, region: "canvas", dx, dy })
const zoom = (t: number, factor: number): RawSample => ({ kind: "zoom", t: T0 + t, region: "canvas", dx: 0, dy: 0, factor })
const click = (t: number, region: string | null, logId?: string): RawSample => ({
    kind: "discrete", t: T0 + t, type: "click", region, target: logId ? { logId } : null, detail: null,
})

describe("aggregateSamples", () => {
    test("サンプルが無ければ全部 0", () => {
        const { events, metrics } = aggregateSamples([], T0)
        expect(events).toEqual([])
        expect(metrics).toEqual({
            scrollCount: 0, scrollEventCount: 0, scrollDistance: 0,
            panCount: 0, zoomCount: 0, clickCount: 0, selectCount: 0, byRegion: {},
        })
    })

    test("300ms 未満の間隔で続いた scroll は 1 回にまとめる", () => {
        const { events, metrics } = aggregateSamples(
            [scroll(0, "timeline-track", 100), scroll(100, "timeline-track", 100), scroll(399, "timeline-track", 50)],
            T0,
        )
        expect(metrics.scrollCount).toBe(1)
        expect(metrics.scrollEventCount).toBe(3)
        expect(metrics.scrollDistance).toBe(250)
        expect(events).toHaveLength(1)
        expect(events[0]).toMatchObject({
            seq: 0, type: "scroll", region: "timeline-track", elapsedMs: 0,
            detail: { eventCount: 3, durationMs: 399, dx: 250, dy: 0, distance: 250 },
        })
    })

    test("間隔が 300ms 以上空いたら別の操作になる", () => {
        const { metrics, events } = aggregateSamples(
            [scroll(0, "timeline-track", 10), scroll(300, "timeline-track", 10), scroll(1000, "timeline-track", 10)],
            T0,
        )
        expect(metrics.scrollCount).toBe(3)
        expect(events.map((e) => e.elapsedMs)).toEqual([0, 300, 1000])
    })

    test("閾値は引数で変えられる（再集計用）", () => {
        const samples = [scroll(0, "a", 10), scroll(500, "a", 10)]
        expect(aggregateSamples(samples, T0).metrics.scrollCount).toBe(2)
        expect(aggregateSamples(samples, T0, 1000).metrics.scrollCount).toBe(1)
    })

    test("領域が違えば別の操作。間に別の領域が挟まってもまとまりは途切れない", () => {
        const { metrics } = aggregateSamples(
            [
                scroll(0, "timeline-track", 100),
                scroll(50, "timeline-card-image", 0, 30),
                scroll(100, "timeline-track", 100),
                scroll(150, "timeline-card-image", 0, -30),
            ],
            T0,
        )
        expect(metrics.scrollCount).toBe(2)
        expect(metrics.scrollDistance).toBe(260)
        expect(metrics.byRegion["timeline-track"]).toMatchObject({ scroll: 1, scrollEvents: 2, scrollDistance: 200 })
        expect(metrics.byRegion["timeline-card-image"]).toMatchObject({ scroll: 1, scrollEvents: 2, scrollDistance: 60 })
    })

    test("pan と zoom は scroll と別に数え、zoom は倍率を掛け合わせる", () => {
        const { metrics, events } = aggregateSamples(
            [pan(0, 5), pan(16, 5), zoom(1000, 1.1), zoom(1050, 1.1), scroll(2000, "layer-tree", 0, 40)],
            T0,
        )
        expect(metrics).toMatchObject({ scrollCount: 1, panCount: 1, zoomCount: 1 })
        expect(metrics.byRegion.canvas).toMatchObject({ pan: 1, zoom: 1, scroll: 0 })
        const z = events.find((e) => e.type === "zoom")!
        expect(z.detail).toMatchObject({ eventCount: 2, factor: 1.21 })
    })

    test("クリック・選択は 1 回ずつ数え、時刻順に seq を振る", () => {
        const select: RawSample = {
            kind: "discrete", t: T0 + 500, type: "select", region: "layer-tree",
            target: { layerNodeId: "n1", layerName: "O_Header" }, detail: { source: "tree" },
        }
        const { metrics, events } = aggregateSamples(
            [click(600, "layer-tree", "x"), select, scroll(100, "layer-tree", 0, 10), click(50, null)],
            T0,
        )
        expect(metrics.clickCount).toBe(2)
        expect(metrics.selectCount).toBe(1)
        expect(metrics.byRegion["layer-tree"].click).toBe(1)
        expect(metrics.byRegion.unknown.click).toBe(1)
        expect(events.map((e) => [e.seq, e.type])).toEqual([[0, "click"], [1, "scroll"], [2, "select"], [3, "click"]])
        expect(events[3].target).toEqual({ logId: "x" })
    })

    test("経過時間は質問の開始からのミリ秒", () => {
        const { events } = aggregateSamples([click(2500, null)], T0 + 1000)
        expect(events[0].elapsedMs).toBe(1500)
        expect(events[0].occurredAt).toBe("2026-11-19T10:00:02.500Z")
    })
})
