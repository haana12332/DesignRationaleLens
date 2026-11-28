import { act } from "react"
import { createRoot } from "react-dom/client"
import type { Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"

import type { Rationale } from "@/domain/designDecision"
import type { LayerNode } from "@/domain/layerTree"
import type { TimelineStepInput } from "@/infra/rationaleApi"

import type { TimelineLinking } from "./TimelineStepForm"
import { TimelineStepForm } from "./TimelineStepForm"

const node = (id: string, figmaId: string, layer: LayerNode["layer"]): LayerNode => ({
    id, figmaId, layer, parentId: null, order: 0, absorbedIds: [], svgId: "cart",
})
const nodes = [node("checkbox", "A_checkbox", "atom"), node("page", "P_cart", "page"), node("button", "M_button_primary", "molecule")]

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

type Setup = { initial?: Rationale | null; selected?: string | null; onSave?: (s: TimelineStepInput) => Promise<void> }

function render({ initial = null, selected = null, onSave = async () => {} }: Setup) {
    const onSelectLayerNode = vi.fn()
    const linking = (selectedLayerNodeId: string | null): TimelineLinking => ({
        layerNodes: nodes,
        selectedLayerNodeId,
        onSelectLayerNode,
        propertyOptionsOf: (n, code) =>
            n.id === "checkbox" && code === "static_property"
                ? [{ key: "fill", label: "塗り", summary: "#1A1A1A", attributeTypes: ["fill"] }]
                : [],
        transitionSourceIds: new Set(["button"]),
    })
    const draw = (sel: string | null) =>
        act(() => {
            root.render(
                <TimelineStepForm
                    initial={initial}
                    stepNumber={1}
                    saving={false}
                    onSave={onSave}
                    onClose={() => {}}
                    linking={linking(sel)}
                />,
            )
        })
    draw(selected)
    return { select: draw, onSelectLayerNode }
}

const decisionOptions = () =>
    Array.from(container.querySelector<HTMLSelectElement>('select[aria-label="判断の種類"]')!.options).map((o) => o.value)
const change = (el: HTMLSelectElement | HTMLTextAreaElement | HTMLInputElement, value: string) =>
    act(() => {
        const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
        Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value)
        el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }))
    })
const button = (text: string) => Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes(text))!

describe("時系列型の編集: キャンバスの要素に紐づける", () => {
    test("新規は「キャンバスで選ぶ」状態で開き、キャンバスで選んだ要素が対象になる", () => {
        const { select } = render({})
        expect(container.textContent).toContain("キャンバスかレイヤーツリーで要素をクリックしてください")
        select("checkbox")
        expect(container.querySelector("[data-selected-element]")?.getAttribute("data-selected-element")).toBe("checkbox")
        // 層の名前 + 接頭辞を除いたレイヤー名（A_checkbox → 原子 / checkbox）
        expect(container.querySelector("[data-selected-element]")?.textContent).toBe("原子checkbox")
    })

    test("要素の層で選べる判断型だけが出る（原子: 配置はなし、属性はプロパティがあるものだけ、遷移がなければリンクなし）", () => {
        render({ selected: "checkbox" })
        const values = decisionOptions()
        expect(values).toContain("component:class_or_token_reuse")
        expect(values).toContain("attribute:static_property")
        expect(values).not.toContain("attribute:dynamic_property")
        expect(values).not.toContain("component:arrangement")
        expect(values.some((v) => v.startsWith("link:"))).toBe(false)
    })

    test("画面遷移がある要素では、状態遷移（リンク）も選べる", () => {
        render({ selected: "button" })
        expect(decisionOptions()).toContain("link:state_transition")
    })

    test("保存すると、判断型・付け先・タイトル・コメントが判断型の形で渡る", async () => {
        const onSave = vi.fn(async () => {})
        render({ selected: "checkbox", onSave })
        change(container.querySelector('select[aria-label="判断の種類"]')!, "component:class_or_token_reuse")
        // タイトルの入力欄はない。操作内容がそのままタイトルになる
        expect(container.textContent).not.toContain("タイトル（")
        change(container.querySelectorAll("textarea")[0], "格納先: EC → O_cart_item")
        change(container.querySelectorAll("textarea")[1], "同じ画面でも使っているチェックボックスを選んだ")
        await act(async () => button("保存して閉じる").click())
        expect(onSave).toHaveBeenCalledWith(
            expect.objectContaining({
                determineType: "class_or_token_reuse",
                target: { kind: "component", layerNodeId: "checkbox" },
                content: "同じ画面でも使っているチェックボックスを選んだ",
                // タイトルと操作内容は必ず同じ
                operationContent: "格納先: EC → O_cart_item",
                payload: expect.objectContaining({
                    comment: "同じ画面でも使っているチェックボックスを選んだ",
                    title: "格納先: EC → O_cart_item",
                    targetLayer: "atom",
                }),
            }),
        )
    })

    test("属性の判断型はプロパティを選ばないと保存できない。選ぶと属性に付く", async () => {
        const onSave = vi.fn(async () => {})
        render({ selected: "checkbox", onSave })
        change(container.querySelector('select[aria-label="判断の種類"]')!, "attribute:static_property")
        change(container.querySelectorAll("textarea")[1], "黒で引き締めた")
        await act(async () => button("保存して閉じる").click())
        expect(onSave).not.toHaveBeenCalled()
        expect(container.textContent).toContain("プロパティを選んでください")

        change(container.querySelector('select[aria-label="プロパティ"]')!, "fill")
        await act(async () => button("保存して閉じる").click())
        expect(onSave).toHaveBeenCalledWith(
            expect.objectContaining({
                target: { kind: "attribute", layerNodeId: "checkbox", attributeTypes: ["fill"] },
                payload: expect.objectContaining({ properties: ["fill"] }),
            }),
        )
    })

    test("紐づいたステップを編集で開くと、その要素をキャンバスで選択して見せる", () => {
        const initial: Rationale = {
            id: "r1", determineType: "object_purpose", target: "component", content: "目的", payload: { comment: "目的" },
            attributeId: null, attributeType: null, operationContent: null, projectId: "p", targetLayerNodeId: "checkbox",
            createdAt: "", updatedAt: "",
        }
        const { onSelectLayerNode } = render({ initial })
        expect(onSelectLayerNode).toHaveBeenCalledWith("checkbox")
        expect(container.querySelector<HTMLSelectElement>('select[aria-label="判断の種類"]')!.value).toBe("component:object_purpose")
    })
})
