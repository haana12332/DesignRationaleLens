import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"

import { releaseSvgObjectUrl, retainSvgObjectUrl, svgObjectUrl } from "./svgObjectUrl"

let created = 0
const revoked: string[] = []

beforeEach(() => {
    vi.useFakeTimers()
    created = 0
    revoked.length = 0
    URL.createObjectURL = vi.fn(() => `blob:test/${++created}`)
    URL.revokeObjectURL = vi.fn((url: string) => {
        revoked.push(url)
    })
})

afterEach(() => {
    vi.runAllTimers()
    vi.useRealTimers()
})

describe("SVG の表示用 URL", () => {
    test("StrictMode の「実行 → 片付け → 再実行」では URL を壊さない", () => {
        const svg = "<svg id='a'/>"
        const url = svgObjectUrl(svg)
        retainSvgObjectUrl(svg)
        releaseSvgObjectUrl(svg) // 片付け
        retainSvgObjectUrl(svg) // 再実行
        vi.advanceTimersByTime(10_000)
        expect(revoked).toEqual([])
        expect(svgObjectUrl(svg)).toBe(url)
    })

    test("同じ SVG なら URL を使い回し、誰も使わなくなってから破棄する", () => {
        const svg = "<svg id='b'/>"
        const a = svgObjectUrl(svg)
        retainSvgObjectUrl(svg)
        const b = svgObjectUrl(svg)
        retainSvgObjectUrl(svg)
        expect(b).toBe(a)
        expect(created).toBe(1)

        releaseSvgObjectUrl(svg)
        vi.advanceTimersByTime(10_000)
        expect(revoked).toEqual([])

        releaseSvgObjectUrl(svg)
        // すぐには破棄しない
        expect(revoked).toEqual([])
        vi.advanceTimersByTime(10_000)
        expect(revoked).toEqual([a])
    })
})
