import { act } from "react"
import { createRoot } from "react-dom/client"
import type { Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"

import type { ExperimentSession } from "@/presentation/hooks/useExperimentSession"

import { ExperimentDrawer } from "./ExperimentDrawer"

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

/** 回答中（2 問中 1 問目）の実験の状態 */
function answering(submit: ExperimentSession["submit"]): ExperimentSession {
    const task = { id: "q1", question: "ヘッダーの配色が決まった理由は？", answer: "" }
    return {
        phase: "answering",
        taskSets: [],
        available: true,
        participantId: "P01",
        taskSet: null,
        questions: [{ index: 0, task }, { index: 1, task: { ...task, id: "q2" } }],
        current: { index: 0, task },
        lockedView: "structure",
        pendingCount: 0,
        sending: false,
        error: null,
        logger: { recordEvent: () => {} },
        start: async () => {},
        submit,
        retry: () => {},
        downloadPending: () => {},
        reset: () => {},
    } as unknown as ExperimentSession
}

const submitButton = () => Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes("回答を送信"))!

describe("課題ドロワー: 質問ごとの自信度", () => {
    test("回答と自信度（5 段階）の両方を入れるまで送信できず、送信すると自信度も渡る", () => {
        const submit = vi.fn()
        act(() => root.render(<ExperimentDrawer experiment={answering(submit)} rationaleView="structure" />))

        const radios = container.querySelectorAll<HTMLInputElement>('[data-confidence] input[type="radio"]')
        expect(radios).toHaveLength(5)
        expect(container.textContent).toContain("まったく自信がない")
        expect(container.textContent).toContain("とても自信がある")

        const textarea = container.querySelector("textarea")!
        act(() => {
            Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(textarea, "ブランドカラーに合わせた")
            textarea.dispatchEvent(new Event("input", { bubbles: true }))
        })
        // 回答だけでは送れない
        expect(submitButton().disabled).toBe(true)

        act(() => radios[1].click())
        expect(submitButton().disabled).toBe(false)
        act(() => submitButton().click())
        expect(submit).toHaveBeenCalledWith("ブランドカラーに合わせた", 2)
    })
})
