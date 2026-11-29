import { act } from "react"
import { createRoot } from "react-dom/client"
import type { Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"

import type { RationalePayload } from "@/domain/designDecision"
import { emptyPayload, findRecordChoice } from "@/domain/designDecision"

import { RationaleItem } from "./RationaleItem"

// 縮小（canvas）は jsdom で動かないので、ファイル名をそのまま data URL にする
vi.mock("@/presentation/utils/imageToDataUrl", () => ({
    imageToDataUrl: async (file: File) => `data:image/jpeg;name=${file.name}`,
}))

let container: HTMLDivElement
let root: Root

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
})

afterEach(() => {
    act(() => root.unmount())
    container.remove()
})

const choice = findRecordChoice("arrangement", "component")!
const png = (name: string) => new File(["x"], name, { type: "image/png" })

/** jsdom には DataTransfer がないので、files と items だけを持つものを作る */
function transfer(files: File[], text = "") {
    return {
        files,
        items: files.map((f) => ({ kind: "file", type: f.type, getAsFile: () => f })),
        getData: () => text,
    }
}

function fire(target: Element, type: "paste" | "drop", files: File[]) {
    const event = new Event(type, { bubbles: true, cancelable: true })
    Object.defineProperty(event, type === "paste" ? "clipboardData" : "dataTransfer", { value: transfer(files) })
    target.dispatchEvent(event)
    return event
}

function renderEditing(onSave: (p: RationalePayload) => Promise<void>) {
    act(() =>
        root.render(
            <RationaleItem
                choice={choice}
                payload={{ ...emptyPayload(choice.spec), comment: "ロゴを左に寄せた" }}
                editing
                onCancel={() => {}}
                onSave={onSave}
            />,
        ),
    )
}

const saveButton = () => Array.from(container.querySelectorAll("button")).find((b) => b.textContent === "保存")!
const flush = () => act(async () => {})

describe("設計根拠の画像を貼り付け・ドロップで付ける", () => {
    test("編集中にどこで Ctrl+V しても、画像の欄に足される", async () => {
        const onSave = vi.fn(async () => {})
        renderEditing(onSave)
        const event = fire(container.querySelector("textarea")!, "paste", [png("a.png"), png("b.png")])
        expect(event.defaultPrevented).toBe(true)
        await flush()
        expect(container.querySelectorAll("[data-image-drop] img")).toHaveLength(2)

        await act(async () => saveButton().click())
        expect(onSave).toHaveBeenCalledWith(
            expect.objectContaining({ images: [{ dataUrl: "data:image/jpeg;name=a.png" }, { dataUrl: "data:image/jpeg;name=b.png" }] }),
        )
    })

    test("文字だけの貼り付けは邪魔しない", async () => {
        renderEditing(vi.fn(async () => {}))
        const event = fire(container.querySelector("textarea")!, "paste", [])
        expect(event.defaultPrevented).toBe(false)
        await flush()
        expect(container.querySelectorAll("[data-image-drop] img")).toHaveLength(0)
    })

    test("画像の枠にドロップしても足される（画像以外のファイルは無視）", async () => {
        renderEditing(vi.fn(async () => {}))
        fire(container.querySelector("[data-image-drop]")!, "drop", [png("c.png"), new File(["x"], "memo.txt", { type: "text/plain" })])
        await flush()
        expect(container.querySelectorAll("[data-image-drop] img")).toHaveLength(1)
    })

    test("保存した画像は小さなキャンバスで表示する", () => {
        act(() =>
            root.render(
                <RationaleItem
                    choice={choice}
                    payload={{ ...emptyPayload(choice.spec), comment: "c", images: [{ dataUrl: "data:image/png;base64,AAA" }] }}
                    editing={false}
                    onCancel={() => {}}
                    onSave={async () => {}}
                />,
            ),
        )
        expect(container.querySelector("[data-zoom-canvas]")).not.toBeNull()
        expect(container.querySelector('[aria-label="画像を拡大表示"]')).not.toBeNull()
    })
})

describe("画像の欄の「（画像なし）」", () => {
    function renderView(payload: RationalePayload) {
        act(() =>
            root.render(
                <RationaleItem choice={choice} payload={{ ...emptyPayload(choice.spec), ...payload }} editing={false} onCancel={() => {}} onSave={async () => {}} />,
            ),
        )
    }
    const labels = () => Array.from(container.querySelectorAll("p")).map((p) => p.textContent)

    test("記録時の画面に画像があれば、空の画像の欄は見出しごと出さない", () => {
        renderView({ comment: "c", images: [], snapshots: [{ dataUrl: "data:image/png;base64,AAA" }] })
        expect(container.textContent).not.toContain("（画像なし）")
        expect(labels()).not.toContain("画像")
        expect(labels()).toContain("記録時の画面")
    })

    test("画像が 1 枚もなければ、これまでどおり「（画像なし）」を出す", () => {
        renderView({ comment: "c", images: [] })
        expect(container.textContent).toContain("（画像なし）")
    })

    test("記録時の画面が空なら、その見出しも出さない", () => {
        renderView({ comment: "c", images: [{ dataUrl: "data:image/png;base64,AAA" }], snapshots: [] })
        expect(labels()).not.toContain("記録時の画面")
        expect(container.textContent).not.toContain("（画像なし）")
    })
})
