import { act } from "react"
import { createRoot } from "react-dom/client"
import type { Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, test } from "vitest"

import { ImageGallery } from "./ImageGallery"

let container: HTMLDivElement
let root: Root

beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
})

afterEach(() => {
    act(() => root.unmount())
    container.remove()
})

const images = [{ dataUrl: "data:image/png;base64,AAA" }, { dataUrl: "data:image/png;base64,BBB" }, { dataUrl: "data:image/png;base64,CCC" }]
const button = (label: string, within: ParentNode = container) => within.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!
const canvasLabel = (within: ParentNode = container) => within.querySelector('[data-zoom-canvas] svg[role="img"]')?.getAttribute("aria-label")

describe("設計根拠の画像（小さなキャンバス）", () => {
    test("1 枚なら切り替えを出さない", () => {
        act(() => root.render(<ImageGallery images={images.slice(0, 1)} label="画像" />))
        expect(container.querySelector("[data-zoom-canvas]")).not.toBeNull()
        expect(container.querySelector('[aria-label="次の画像"]')).toBeNull()
        expect(canvasLabel()).toBe("画像")
    })

    test("複数枚は ‹ › とサムネイルで切り替える（端で一周する）", () => {
        act(() => root.render(<ImageGallery images={images} label="画像" />))
        expect(container.textContent).toContain("1 / 3")
        act(() => button("次の画像").click())
        expect(container.textContent).toContain("2 / 3")
        act(() => button("前の画像").click())
        act(() => button("前の画像").click())
        expect(container.textContent).toContain("3 / 3")
        act(() => button("画像 1").click())
        expect(canvasLabel()).toBe("画像（1 / 3）")
    })

    test("拡大アイコンでポップアップに出し、← → で切り替え、Esc で閉じる", () => {
        act(() => root.render(<ImageGallery images={images} label="画像" />))
        act(() => button("画像（1 / 3）を拡大表示").click())
        const dialog = () => document.body.querySelector<HTMLElement>('[role="dialog"]')
        expect(dialog()).not.toBeNull()
        act(() => {
            window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }))
        })
        expect(canvasLabel(dialog()!)).toBe("画像（2 / 3）")
        // ポップアップの中でも ‹ › で切り替えられる
        act(() => button("次の画像", dialog()!).click())
        expect(canvasLabel(dialog()!)).toBe("画像（3 / 3）")
        act(() => {
            window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
        })
        expect(dialog()).toBeNull()
        // 閉じたあとも、見ていた画像のまま
        expect(container.textContent).toContain("3 / 3")
    })
})
