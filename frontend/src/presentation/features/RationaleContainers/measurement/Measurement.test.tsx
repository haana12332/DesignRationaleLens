import { act } from "react"
import { createRoot } from "react-dom/client"
import type { Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, test } from "vitest"

import type { RationalePayload } from "@/domain/designDecision"
import { findRecordChoice, withMeasurements } from "@/domain/designDecision"
import type { GuiElement } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"

import { RationaleItem } from "../sections/RationaleItem"
import { MeasurementScope } from "./MeasurementScope"

// カートの商品の行: チェックボックス（x 24〜43）と商品画像（x 60〜156）の間隔は 17
const element: GuiElement = { id: "a1", name: "P_cart", x: 0, y: 0, width: 402, height: 400 }
const node = (id: string, parentId: string | null): LayerNode => ({
    id, figmaId: id, layer: "atom", parentId, order: 0, absorbedIds: [], svgId: "a1",
})
const nodes: LayerNode[] = [node("A_checkbox", null), node("A_cart_item_image", null)]
const bboxes = new Map([
    ["A_checkbox", { x: 24, y: 91, width: 19, height: 19 }],
    ["A_cart_item_image", { x: 60, y: 24, width: 96, height: 128 }],
])
const choice = findRecordChoice("object_creation", "component")!

let container: HTMLDivElement
let root: Root

beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    // jsdom には ResizeObserver がない（コメントの「続きを読む」の判定に使う）
    globalThis.ResizeObserver ??= class {
        observe() {}
        unobserve() {}
        disconnect() {}
    } as unknown as typeof ResizeObserver
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
})

afterEach(() => {
    act(() => root.unmount())
    container.remove()
})

function render(payload: RationalePayload, editing: boolean) {
    act(() => {
        root.render(
            <svg>
                <MeasurementScope node={nodes[0]} elements={[element]} layerNodes={nodes} layerBBoxes={bboxes} zoom={1}>
                    <foreignObject>
                        <RationaleItem
                            choice={choice}
                            payload={payload}
                            editing={editing}
                            onStartEdit={() => {}}
                            onCancel={() => {}}
                            onSave={async () => {}}
                        />
                    </foreignObject>
                </MeasurementScope>
            </svg>,
        )
    })
}

const article = () => container.querySelector("article")!
const drawn = () => container.querySelectorAll("[data-measurement]")
const hover = (over: boolean) =>
    act(() => {
        article().dispatchEvent(new MouseEvent(over ? "mouseover" : "mouseout", { bubbles: true, relatedTarget: document.body }))
    })

describe("メジャー", () => {
    const payload = withMeasurements({ comment: "チェックボックスと画像の間を空けた" }, [
        { id: "m1", fromLayerNodeId: "A_checkbox", toLayerNodeId: "A_cart_item_image", axis: "horizontal" },
    ])

    test("レビュー者が設計根拠にホバーしている間だけ、キャンバスに距離が出る", () => {
        render(payload, false)
        expect(container.textContent).toContain("メジャー 1（ホバーで表示）")
        expect(drawn()).toHaveLength(0)

        hover(true)
        expect(drawn()).toHaveLength(1)
        expect(drawn()[0].textContent).toBe("17")

        hover(false)
        expect(drawn()).toHaveLength(0)
    })

    test("研究者が編集しているときは、メジャーを置くとすぐキャンバスに出る", () => {
        render({ comment: "x" }, true)
        expect(drawn()).toHaveLength(0)
        const add = Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes("メジャーを置く"))!
        act(() => add.click())
        // 起点は設計根拠の対象（A_checkbox）、終点なし → チェックボックスの幅 19
        expect(drawn()).toHaveLength(1)
        expect(drawn()[0].textContent).toBe("19")
    })
})
