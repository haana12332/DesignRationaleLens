import { act } from "react"
import { createRoot } from "react-dom/client"
import type { Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, test } from "vitest"

import type { GuiElement } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"
import type { PrototypeState } from "@/domain/prototype"

import { PrototypeOverlay } from "./PrototypeOverlay"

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
    { id: "home", name: "P_home", x: 0, y: 0, width: 400, height: 800 },
    { id: "cart", name: "P_cart", x: 1000, y: 0, width: 400, height: 800 },
    { id: "toast", name: "O_toast", x: 2000, y: 0, width: 300, height: 80 },
]
const node = (id: string, svgId: string): LayerNode => ({ id, figmaId: id, layer: "atom", parentId: null, order: 0, absorbedIds: [], svgId })
const layerNodes = [node("cart-button", "home"), node("menu-button", "home"), node("save-button", "home")]
const bboxes = new Map(layerNodes.map((n, i) => [n.id, { x: 10, y: 10 + i * 60, width: 80, height: 40 }]))

const prototype: PrototypeState = {
    // 表示枠を決めたページ（edit のときだけ赤い破線の枠が出る）
    pageSettings: [{ artifactId: "home", viewportWidth: 400, viewportHeight: 600, scrollDirection: "vertical", fixedLayerNodeIds: [], scrollLayers: [], stickyLayers: [] }],
    screenTransitions: [
        { sourceLayerNodeId: "cart-button", trigger: "click", action: "navigate", destinationArtifactId: "cart", destinationLayerNodeId: null, animation: "instant" },
        { sourceLayerNodeId: "menu-button", trigger: "click", action: "navigate", destinationArtifactId: "cart", destinationLayerNodeId: null, animation: "instant" },
    ],
    overlays: [
        {
            id: "o1", name: "O_toast", screenArtifactId: "home", overlayArtifactId: "toast", sourceLayerNodeId: "save-button",
            trigger: { type: "user_action", detail: "" }, appearance: "popup", contextPreserved: true,
            dismiss: [{ type: "outside_click" }], position: { type: "center" }, closeLayerNodeId: null,
        },
    ],
}

function render(variant: "edit" | "review", selectedLayerNodeId: string | null) {
    act(() =>
        root.render(
            <svg>
                <PrototypeOverlay
                    variant={variant}
                    elements={elements}
                    layerNodes={layerNodes}
                    layerBBoxes={bboxes}
                    prototype={prototype}
                    selectedLayerNodeId={selectedLayerNodeId}
                    zoom={1}
                    onSelectTransition={() => {}}
                />
            </svg>,
        ),
    )
}

const marks = () => Array.from(container.querySelectorAll<SVGGElement>("[data-link-mark]")).map((g) => g.dataset.linkMark).sort()
const arrows = () => container.querySelectorAll("polygon").length

describe("リンク線（構造型で設計根拠を見ているとき）", () => {
    test("選択中のノードを起点とするリンクの矢印だけを描き、ほかの起点には ↗ の印だけを付ける", () => {
        render("review", "cart-button")
        expect(arrows()).toBe(1)
        expect(marks()).toEqual(["menu-button", "save-button"])
        // クリック判定の線（プロトタイプモードの編集用）は付けない
        expect(container.querySelector("[data-link-source]")).toBeNull()
    })

    test("オーバレイの起点を選んだら、その緑の矢印を描く", () => {
        render("review", "save-button")
        expect(container.querySelector('[data-overlay-link="o1"]')).not.toBeNull()
        expect(marks()).toEqual(["cart-button", "menu-button"])
    })

    test("何も選んでいなければ、矢印は描かず印だけ", () => {
        render("review", null)
        expect(arrows()).toBe(0)
        expect(marks()).toHaveLength(3)
    })

    test("表示枠などのプロトタイプの印は、プロトタイプモード（edit）でだけ出す", () => {
        render("review", "cart-button")
        expect(container.textContent).not.toContain("400×600")
        render("edit", "cart-button")
        expect(container.textContent).toContain("400×600")
        expect(marks()).toEqual([])
        expect(arrows()).toBe(3)
    })
})
