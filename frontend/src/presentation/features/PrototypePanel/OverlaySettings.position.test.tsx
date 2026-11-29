import { act } from "react"
import { createRoot } from "react-dom/client"
import type { Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"

import type { GuiElement } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"
import type { Overlay } from "@/domain/overlay"
import { defaultOverlay } from "@/domain/overlay"

import { OverlaySettings } from "./OverlaySettings"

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

const elements: GuiElement[] = [
    { id: "home", name: "P_home", x: 0, y: 0, width: 375, height: 800 },
    { id: "toast", name: "O_toast", x: 500, y: 0, width: 275, height: 200 },
]
const node: LayerNode = { id: "btn", figmaId: "A_button", layer: "atom", parentId: null, order: 0, absorbedIds: [], svgId: "home" }
const overlay = (patch: Partial<Overlay> = {}): Overlay => ({
    ...defaultOverlay({ id: "o1", screenArtifactId: "home", overlayArtifactId: "toast", sourceLayerNodeId: "btn", name: "O_toast" }),
    ...patch,
})

function render(value: Overlay, onChange = vi.fn()) {
    act(() =>
        root.render(
            <OverlaySettings
                overlay={value}
                node={node}
                elements={elements}
                layerNodes={[node]}
                pageLabels={new Map([["home", "P_home"], ["toast", "O_toast"]])}
                viewport={{ width: 375, height: 800 }}
                onChange={onChange}
            />,
        ),
    )
    return onChange
}

const cell = (type: string) => container.querySelector<HTMLButtonElement>(`[data-position="${type}"]`)!
const manualBox = () =>
    Array.from(container.querySelectorAll<HTMLLabelElement>("label")).find((l) => l.textContent?.includes("手動"))!.querySelector("input")!

describe("オーバレイの表示場所", () => {
    test("中央・左上・上中央・右上・左下・下中央・右下の 7 つを選べ、選んだものが押された状態になる", () => {
        const onChange = render(overlay())
        expect(container.querySelectorAll("[data-position]")).toHaveLength(7)
        expect(cell("center").getAttribute("aria-pressed")).toBe("true")
        act(() => cell("top_right").click())
        expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ position: { type: "top_right" } }))
    })

    test("手動に切り替えると、いま見えている位置を X・Y にする（下中央 → X 50・Y 600）", () => {
        const onChange = render(overlay({ position: { type: "bottom_center" } }))
        act(() => manualBox().click())
        expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ position: { type: "manual", x: 50, y: 600 } }))
    })

    test("手動の X・Y を入れて確定すると保存する。数でない値は元に戻す", () => {
        const onChange = render(overlay({ position: { type: "manual", x: 10, y: 20 } }))
        const x = container.querySelector<HTMLInputElement>('[aria-label="表示場所の X（px）"]')!
        const setValue = (el: HTMLInputElement, v: string) => {
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, v)
            el.dispatchEvent(new Event("input", { bubbles: true }))
        }
        act(() => setValue(x, "32"))
        act(() => x.dispatchEvent(new FocusEvent("focusout", { bubbles: true })))
        expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ position: { type: "manual", x: 32, y: 20 } }))

        onChange.mockClear()
        act(() => setValue(x, "abc"))
        act(() => x.dispatchEvent(new FocusEvent("focusout", { bubbles: true })))
        expect(onChange).not.toHaveBeenCalled()
        expect(x.value).toBe("10")
    })

    test("手動を外すと中央に戻る", () => {
        const onChange = render(overlay({ position: { type: "manual", x: 10, y: 20 } }))
        act(() => manualBox().click())
        expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ position: { type: "center" } }))
    })
})
