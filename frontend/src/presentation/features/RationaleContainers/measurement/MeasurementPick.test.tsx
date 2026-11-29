import { act, useMemo, useState } from "react"
import { createRoot } from "react-dom/client"
import type { Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, test } from "vitest"

import { findRecordChoice } from "@/domain/designDecision"
import type { GuiElement } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"
import { LayerPickContext } from "@/presentation/hooks/layerPick"
import type { LayerPickContextValue, LayerPickRequest } from "@/presentation/hooks/layerPick"

import { RationaleItem } from "../sections/RationaleItem"
import { MeasurementScope } from "./MeasurementScope"

// カートの商品の行: チェックボックス（x 24〜43）と商品画像（x 60〜156）の間隔は 17。別ページにもレイヤーがある
const element: GuiElement = { id: "cart", name: "P_cart", x: 0, y: 0, width: 402, height: 400 }
const node = (id: string, svgId = "cart"): LayerNode => ({ id, figmaId: id, layer: "atom", parentId: null, order: 0, absorbedIds: [], svgId })
const nodes: LayerNode[] = [node("A_checkbox"), node("A_cart_item_image"), node("A_other_page", "home")]
const bboxes = new Map([
    ["A_checkbox", { x: 24, y: 91, width: 19, height: 19 }],
    ["A_cart_item_image", { x: 60, y: 24, width: 96, height: 128 }],
])
const choice = findRecordChoice("object_creation", "component")!

/** DesignPage と同じ仕組み: 指定を頼まれている間、ツリーのクリックは選択ではなく指定になる */
function Harness({ onSelect }: { onSelect: (id: string) => void }) {
    const [request, setRequest] = useState<LayerPickRequest | null>(null)
    const [error, setError] = useState<string | null>(null)
    const value = useMemo<LayerPickContextValue>(
        () => ({ request, start: (r) => setRequest(r), cancel: () => setRequest(null) }),
        [request],
    )
    const clickTree = (id: string) => {
        if (request) {
            const problem = request.onPick(id)
            setError(problem)
            if (problem === null) setRequest(null)
            return
        }
        onSelect(id)
    }
    return (
        <LayerPickContext.Provider value={value}>
            <nav>
                {request && <p data-prompt>{request.prompt}</p>}
                {error && <p data-pick-error>{error}</p>}
                {nodes.map((n) => (
                    <button key={n.id} data-tree={n.id} onClick={() => clickTree(n.id)}>
                        {n.id}
                    </button>
                ))}
            </nav>
            <svg>
                <MeasurementScope node={nodes[0]} elements={[element]} layerNodes={nodes} layerBBoxes={bboxes} zoom={1}>
                    <foreignObject>
                        <RationaleItem
                            choice={choice}
                            payload={{ comment: "x" }}
                            editing
                            onStartEdit={() => {}}
                            onCancel={() => {}}
                            onSave={async () => {}}
                        />
                    </foreignObject>
                </MeasurementScope>
            </svg>
        </LayerPickContext.Provider>
    )
}

let container: HTMLDivElement
let root: Root
let selected: string[]

beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    selected = []
    act(() => root.render(<Harness onSelect={(id) => selected.push(id)} />))
})

afterEach(() => {
    act(() => root.unmount())
    container.remove()
})

const click = (el: Element | null | undefined) => act(() => (el as HTMLElement).click())
const buttonWith = (text: string) => Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes(text))
const drawn = () => Array.from(container.querySelectorAll("[data-measurement]")).map((g) => g.textContent)

describe("メジャーをレイヤーツリーから置く", () => {
    test("＋ で起点をこの要素にして、ツリーでクリックした要素を終点にする（選択は変わらない）", () => {
        click(buttonWith("メジャーを置く"))
        expect(container.querySelector("[data-prompt]")?.textContent).toContain("終点にするレイヤーをクリック")
        expect(container.querySelector('[data-measurement-end="to"]')?.textContent).toBe("ツリーで選択中…")

        click(container.querySelector('[data-tree="A_cart_item_image"]'))
        expect(selected).toEqual([])
        expect(container.querySelector("[data-prompt]")).toBeNull()
        // ツリーと同じく、接頭辞（A_ など）を除いた名前で出す
        expect(container.querySelector('[data-measurement-end="from"]')?.textContent).toBe("checkbox")
        expect(container.querySelector('[data-measurement-end="to"]')?.textContent).toBe("cart_item_image")
        expect(drawn()).toEqual(["17"])
    })

    test("別のページのレイヤーは受け付けず、指定を続ける", () => {
        click(buttonWith("メジャーを置く"))
        click(container.querySelector('[data-tree="A_other_page"]'))
        expect(container.querySelector("[data-pick-error]")?.textContent).toContain("同じページのレイヤー")
        expect(container.querySelector("[data-prompt]")).not.toBeNull()
    })

    test("終点なしにすると起点の大きさを測る。起点のボタンから起点も選び直せる", () => {
        click(buttonWith("メジャーを置く"))
        click(buttonWith("終点なし"))
        expect(container.querySelector('[data-measurement-end="to"]')?.textContent).toBe("（起点の大きさ）")
        expect(drawn()).toEqual(["19"])

        click(container.querySelector('[data-measurement-end="from"]'))
        click(container.querySelector('[data-tree="A_cart_item_image"]'))
        expect(drawn()).toEqual(["96"])
    })

    test("指定していないときのツリーのクリックは、ふつうの選択", () => {
        click(container.querySelector('[data-tree="A_cart_item_image"]'))
        expect(selected).toEqual(["A_cart_item_image"])
    })
})
