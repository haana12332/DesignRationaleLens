import { act } from "react"
import { createRoot } from "react-dom/client"
import type { Root } from "react-dom/client"
import { MemoryRouter } from "react-router"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"

import { clearParticipant, saveParticipant } from "@/infra/participantStore"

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
    clearParticipant()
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
        nextTask: () => {},
        reset: () => {},
    } as unknown as ExperimentSession
}

const submitButton = () => Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes("回答を送信"))!

describe("課題ドロワー: 質問ごとの自信度", () => {
    test("回答と自信度（5 段階）の両方を入れるまで送信できず、送信すると自信度も渡る", () => {
        const submit = vi.fn()
        act(() => root.render(<MemoryRouter><ExperimentDrawer experiment={answering(submit)} rationaleView="structure" /></MemoryRouter>))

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

/** 開始前（intro）の実験の状態 */
function intro(start: ExperimentSession["start"]): ExperimentSession {
    const set = { id: "SA-01", label: "小規模タスクA", projectName: "p", tasks: [{ id: "q1", question: "?", answer: "" }] }
    return { ...answering(vi.fn()), phase: "intro", current: null, questions: [], taskSets: [set], start } as unknown as ExperimentSession
}

const buttonByText = (text: string) =>
    Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes(text))

describe("課題ドロワー: 被験者情報はホームで入力する", () => {
    test("被験者が未登録なら、入力欄ではなくホームへ戻るボタンを出す", () => {
        act(() => root.render(<MemoryRouter><ExperimentDrawer experiment={intro(vi.fn())} rationaleView="structure" /></MemoryRouter>))
        expect(container.querySelectorAll("input")).toHaveLength(0)
        expect(buttonByText("ホームで被験者情報を入力する")).toBeDefined()
        expect(buttonByText("課題を始める")).toBeUndefined()
    })

    test("登録済みなら、入力なしで登録した情報を使って課題を始められる", () => {
        const profile = { affiliation: "A大学", grade: "修士1年", hasDesignWorkExperience: false, uiDesignYears: 1 } as const
        saveParticipant("P07", profile)
        const start = vi.fn(async () => {})
        act(() => root.render(<MemoryRouter><ExperimentDrawer experiment={intro(start)} rationaleView="structure" /></MemoryRouter>))
        expect(container.textContent).toContain("P07")
        expect(container.querySelectorAll("input")).toHaveLength(0)
        act(() => buttonByText("課題を始める")!.click())
        expect(start).toHaveBeenCalledWith("P07", profile, "SA-01")
    })
})
