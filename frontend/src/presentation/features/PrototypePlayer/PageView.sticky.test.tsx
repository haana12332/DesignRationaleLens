import { act } from "react"
import { createRoot } from "react-dom/client"
import type { Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, test } from "vitest"

import type { GuiElement } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"
import type { PageSettings, ScreenTransition } from "@/domain/prototype"

import { PageView } from "./PageView"

// 商品詳細（402 × 2181）を iPhone 17 の表示枠（402 × 874）で見る。
// 「カートに入れる」ボタンはページ上の y = 1200（最初は表示枠の外）、高さ 52
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="402" height="2181" viewBox="0 0 402 2181">
<g id="P_product_detail"><rect width="402" height="2181" fill="#F9F9F9"/>
<g id="M_button_primary"><rect id="A_button_bg" x="26" y="1200" width="352" height="52" fill="#1A1A1A"/></g>
</g></svg>`

const element: GuiElement = { id: "a1", name: "P_product_detail", x: 0, y: 0, width: 402, height: 2181, svgContent: SVG }
const nodes: LayerNode[] = [
    { id: "page", figmaId: "P_product_detail", layer: "page", parentId: null, order: 0, absorbedIds: [], svgId: "a1" },
    { id: "button", figmaId: "M_button_primary", layer: "molecule", parentId: "page", order: 0, absorbedIds: [], svgId: "a1" },
]
const bboxes = new Map([
    ["page", { x: 0, y: 0, width: 402, height: 2181 }],
    ["button", { x: 26, y: 1200, width: 352, height: 52 }],
])
const settings = (keepAfterStuck: boolean): PageSettings => ({
    artifactId: "a1",
    viewportWidth: 402,
    viewportHeight: 874,
    scrollDirection: "vertical",
    fixedLayerNodeIds: [],
    scrollLayers: [],
    stickyLayers: [{ layerNodeId: "button", edge: "bottom", keepAfterStuck }],
})
const addToCart: ScreenTransition = {
    sourceLayerNodeId: "button", trigger: "click", action: "back",
    destinationArtifactId: null, destinationLayerNodeId: null, animation: "instant",
}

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

function render(keepAfterStuck: boolean) {
    act(() => {
        root.render(
            <PageView
                element={element}
                nodes={nodes}
                bboxes={bboxes}
                settings={settings(keepAfterStuck)}
                actions={[{ kind: "screen", sourceLayerNodeId: "button", transition: addToCart }]}
                highlightHotspots={false}
                initialScroll={{ x: 0, y: 0 }}
                scale={1}
                interactive
                onHotspot={() => {}}
                onMiss={() => {}}
            />,
        )
    })
    const sticky = container.querySelector<HTMLDivElement>("[data-sticky-layer]")!
    const scroller = sticky.parentElement!.firstElementChild as HTMLDivElement
    const scrollTo = (y: number) =>
        act(() => {
            scroller.scrollTop = y
            scroller.dispatchEvent(new Event("scroll"))
        })
    return { sticky, scrollTo }
}

describe("PageView: 下端に来たらその場で止まるレイヤー", () => {
    test("最初はページと一緒に動き、下端に来たら止まり、上へ戻っても下端に表示したまま", () => {
        const { sticky, scrollTo } = render(true)
        expect(sticky.dataset.stickyLayer).toBe("bottom")
        // 開いた直後: 本来の位置（表示枠の外）
        expect(sticky.style.top).toBe("1200px")

        scrollTo(300)
        expect(sticky.style.top).toBe("900px")
        expect(sticky.dataset.stuck).toBe("false")

        // 874 - 52 = 822 に来たら止まる
        scrollTo(378)
        expect(sticky.style.top).toBe("822px")
        expect(sticky.dataset.stuck).toBe("true")

        scrollTo(1300)
        expect(sticky.style.top).toBe("822px")

        // 上へ戻っても下端のまま
        scrollTo(0)
        expect(sticky.style.top).toBe("822px")
    })

    test("「外す」設定なら、上へ戻ると元の位置に戻る", () => {
        const { sticky, scrollTo } = render(false)
        scrollTo(500)
        expect(sticky.style.top).toBe("822px")
        scrollTo(0)
        expect(sticky.style.top).toBe("1200px")
    })

    test("ボタンのクリック領域は、止まったレイヤーと一緒に動く", () => {
        const { sticky } = render(true)
        expect(sticky.querySelector("[data-hotspot]")).not.toBeNull()
    })
})
