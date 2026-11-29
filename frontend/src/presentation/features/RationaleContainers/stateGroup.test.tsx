import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, useEffect, useMemo, useState } from "react"
import type { ReactNode } from "react"
import { createRoot } from "react-dom/client"
import type { Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"

import type { Rationale } from "@/domain/designDecision"
import type { GuiElement } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"
import type { ComponentStateGroup } from "@/domain/stateGroup"
import { LayerPickContext } from "@/presentation/hooks/layerPick"
import type { LayerPickContextValue, LayerPickRequest } from "@/presentation/hooks/layerPick"

import { RationaleContainers } from "./RationaleContainers"

// P_home の O_header（通常）と、P_home_menu の O_header（メニュー開）、P_search の O_header（グループ外）
const elements: GuiElement[] = [
    { id: "home", name: "P_home", x: 0, y: 0, width: 400, height: 800, svgContent: "<svg/>" },
    { id: "menu", name: "P_home_menu", x: 1000, y: 0, width: 400, height: 800, svgContent: "<svg/>" },
    { id: "search", name: "P_search", x: 2000, y: 0, width: 400, height: 800, svgContent: "<svg/>" },
]
const node = (id: string, svgId: string): LayerNode => ({
    id, figmaId: "O_header", layer: "organism", parentId: null, order: 0, absorbedIds: [], svgId,
})
const homeHeader = node("home-header", "home")
const menuHeader = node("menu-header", "menu")
const searchHeader = node("search-header", "search")
const layerNodes = [homeHeader, menuHeader, searchHeader]
const bboxes = new Map(layerNodes.map((n) => [n.id, { x: 0, y: 0, width: 400, height: 80 }]))
const group: ComponentStateGroup = {
    id: "g1",
    name: "O_header",
    states: [
        { id: "s2", layerNodeId: "menu-header", stateName: "メニュー開", isBase: false, sortOrder: 1 },
        { id: "s1", layerNodeId: "home-header", stateName: "通常", isBase: true, sortOrder: 0 },
    ],
}

const rationale = (id: string, determineType: string, target: Rationale["target"], comment: string): Rationale => ({
    id,
    determineType,
    target,
    content: comment,
    payload: { comment },
    attributeId: null,
    attributeType: null,
    operationContent: null,
    projectId: null,
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
})

let container: HTMLDivElement
let root: Root
let client: QueryClient
/** いま頼まれているレイヤーの指定（DesignPage ではツリーかキャンバスのクリックで onPick を呼ぶ） */
let pickRequest: LayerPickRequest | null = null
const setPickRequest = (r: LayerPickRequest | null) => {
    pickRequest = r
}

beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    globalThis.ResizeObserver ??= class {
        observe() {}
        unobserve() {}
        disconnect() {}
    } as unknown as typeof ResizeObserver
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    // 設計根拠は読み込み済みにしておく（API は呼ばない）
    client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } })
    client.setQueryData(["rationales", "node", "home-header"], {
        component: [rationale("r1", "object_creation", "component", "サイト全体の導線をまとめる")],
        attributes: [],
    })
    client.setQueryData(["rationales", "node", "menu-header"], { component: [], attributes: [] })
    client.setQueryData(["rationales", "node", "search-header"], { component: [], attributes: [] })
    client.setQueryData(["rationales", "state", "s1"], { state: [rationale("r2", "state_design", "state", "最初に表示する。メニューは閉じている")] })
    client.setQueryData(["rationales", "state", "s2"], { state: [rationale("r3", "state_design", "state", "☰ を押すと開く")] })
})

afterEach(() => {
    act(() => root.unmount())
    container.remove()
    vi.restoreAllMocks()
})

/** レイヤーの指定を受け付ける（DesignPage と同じ窓口） */
function PickHarness({ children, onRequest }: { children: ReactNode; onRequest: (r: LayerPickRequest | null) => void }) {
    const [request, setRequest] = useState<LayerPickRequest | null>(null)
    useEffect(() => {
        onRequest(request)
    }, [onRequest, request])
    const value = useMemo<LayerPickContextValue>(() => ({ request, start: setRequest, cancel: () => setRequest(null) }), [request])
    return <LayerPickContext.Provider value={value}>{children}</LayerPickContext.Provider>
}

function render(selected: LayerNode, opts: { groups?: ComponentStateGroup[]; canManage?: boolean } = {}) {
    const { groups = [group], canManage = false } = opts
    act(() => {
        root.render(
            <QueryClientProvider client={client}>
                <PickHarness onRequest={setPickRequest}>
                    <svg>
                        <RationaleContainers
                            target={{ kind: "node", node: selected }}
                            elements={elements}
                            layerNodes={layerNodes}
                            layerBBoxes={bboxes}
                            attributesByNode={new Map()}
                            nodeKind="frame"
                            zoom={1}
                            stateGroups={groups}
                            projectId="p1"
                            canManageStates={canManage}
                        />
                    </svg>
                </PickHarness>
            </QueryClientProvider>,
        )
    })
}

const left = () => container.querySelector<HTMLElement>('[data-side="left"]')!
const right = () => container.querySelector<HTMLElement>('[data-side="right"]')!
const cards = () => Array.from(left().querySelectorAll<HTMLElement>("[data-state-card]"))

describe("状態グループ: 状態は左コンテナにだけ並べる", () => {
    test("状態ごとに、小さなキャンバスと状態の設計根拠を基本状態から順に並べる", () => {
        render(menuHeader)
        expect(cards().map((c) => c.dataset.stateCard)).toEqual(["通常", "メニュー開"])
        for (const c of cards()) expect(c.querySelector("[data-zoom-canvas]")).not.toBeNull()
        expect(cards()[0].textContent).toContain("最初に表示する。メニューは閉じている")
        expect(cards()[1].textContent).toContain("☰ を押すと開く")
        expect(cards()[1].textContent).toContain("選択中")
        // 右コンテナには状態を出さない
        expect(right().querySelector("[data-state-card]")).toBeNull()
    })

    test("状態に付けられるのは「状態設計」だけで、記録するのは作成理由と起きる条件の 2 つ（画像なし）", () => {
        render(homeHeader)
        const add = cards()[0].querySelector<HTMLButtonElement>('[aria-label="設計根拠を追加"]')!
        act(() => add.click())
        const choices = Array.from(cards()[0].querySelectorAll<HTMLElement>("[data-choice]")).map((c) => c.dataset.choice)
        expect(choices).toEqual(["state_design@state"])
        act(() => cards()[0].querySelector<HTMLButtonElement>('[data-choice="state_design@state"]')!.click())
        const editor = cards()[0].querySelector("[data-rationale-editor]")!
        expect(editor.querySelectorAll("textarea")).toHaveLength(2)
        expect(editor.querySelector("[data-image-drop]")).toBeNull()
    })

    test("小さなキャンバスの拡大アイコンで、ポップアップに大きく出す（Esc で閉じる）", () => {
        render(homeHeader)
        const expand = cards()[0].querySelector<HTMLButtonElement>('[aria-label$="を拡大表示"]')!
        act(() => expand.click())
        const dialog = document.body.querySelector('[role="dialog"]')
        expect(dialog?.querySelector("[data-zoom-canvas]")).not.toBeNull()
        act(() => {
            window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
        })
        expect(document.body.querySelector('[role="dialog"]')).toBeNull()
    })

    test("目的がまだない状態では、基本状態の目的を代わりに出す", () => {
        render(menuHeader)
        expect(left().querySelector("[data-purpose-fallback]")?.textContent).toContain("サイト全体の導線をまとめる")
    })
})

describe("状態の追加: レイヤーツリーで別の状態のコンポーネントを選ぶ", () => {
    const addButton = () => left().querySelector<HTMLButtonElement>('[data-log-id="state-add"]')

    /** ＋ 状態を追加 → ツリーでレイヤーをクリックした、とする。受け付けなければ理由が返る */
    function pick(layerNodeId: string): string | null {
        act(() => addButton()!.click())
        expect(pickRequest).not.toBeNull()
        let problem: string | null = null
        act(() => {
            problem = pickRequest!.onPick(layerNodeId)
            if (problem === null) pickRequest = null
        })
        return problem
    }

    test("研究者だけが状態を追加できる（被験者の回答中は出さない）", () => {
        render(homeHeader)
        expect(addButton()).toBeNull()
        render(homeHeader, { canManage: true })
        expect(addButton()).not.toBeNull()
    })

    test("選んでいる間は案内を出し、やめられる", () => {
        render(homeHeader, { canManage: true })
        act(() => addButton()!.click())
        expect(left().querySelector('[role="status"]')?.textContent).toContain("レイヤーツリーで")
        act(() => Array.from(left().querySelectorAll("button")).find((b) => b.textContent?.includes("やめる"))!.click())
        expect(pickRequest).toBeNull()
        expect(addButton()).not.toBeNull()
    })

    test("グループ外のコンポーネントでも、選ぶと状態名を入れて状態グループを作れる", () => {
        render(homeHeader, { groups: [], canManage: true })
        expect(pick("search-header")).toBeNull()
        const form = left().querySelector('[aria-label="状態を追加"]')
        expect(form?.textContent).toContain("別の状態として追加します")
        // まだグループがないので、選択中のコンポーネントの状態名も入れる
        expect(form?.querySelectorAll("input")).toHaveLength(2)
    })

    test("自分自身・同じページのコンポーネントは受け付けず、理由を返す（選び直せる）", () => {
        render(homeHeader, { canManage: true })
        expect(pick("home-header")).toContain("別のレイヤー")
        expect(left().querySelector('[aria-label="状態を追加"]')).toBeNull()
    })
})
