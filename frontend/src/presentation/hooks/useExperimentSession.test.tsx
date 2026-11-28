import { act } from "react"
import { createRoot } from "react-dom/client"
import type { Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"

import type { ParticipantProfile } from "@/domain/experiment"
import type { SubmitAttemptDto } from "@/infra/experimentApi"

import type { ExperimentSession } from "./useExperimentSession"
import { useExperimentSession } from "./useExperimentSession"

const api = vi.hoisted(() => ({
    createExperimentSession: vi.fn(),
    submitQuestionAttempt: vi.fn(),
    finishExperimentSession: vi.fn(),
}))
vi.mock("@/infra/experimentApi", () => api)

// 実際の課題（taskSets.ts）を書き換えてもテストが変わらないよう、固定の課題セットを使う
vi.mock("@/domain/experiment/taskSets", () => ({
    TASK_SETS: [
        {
            id: "default",
            label: "課題セット A",
            projectName: "サンプルプロジェクト",
            tasks: [
                { id: "t1-q1", question: "ヘッダーの配色が決まった理由は何ですか？", answer: "コントラストを確保するため" },
                { id: "t1-q2", question: "ナビゲーションの項目数を減らした理由は何ですか？", answer: "" },
                { id: "t2-q1", question: "商品画像のサイズを決めた理由は何ですか？", answer: "" },
            ],
        },
    ],
}))

// eslint-disable-next-line @typescript-eslint/no-explicit-any
;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const PROFILE: ParticipantProfile = { affiliation: " 芝浦工業大学 山崎研究室 ", grade: "修士1年", hasDesignWorkExperience: false, uiDesignYears: 1.5 }

let root: Root
let container: HTMLDivElement
let session: ExperimentSession

function Harness({ projectName, onRender }: { projectName: string; onRender: (s: ExperimentSession) => void }) {
    onRender(useExperimentSession("project-1", projectName, "timeline"))
    return null
}

function mount(projectName = "サンプルプロジェクト") {
    act(() => root.render(<Harness projectName={projectName} onRender={(s) => { session = s }} />))
}

/** data-log-region 付きのスクロール領域を作り、scroll イベントを発生させる */
function scrollIn(el: HTMLElement, left: number) {
    el.scrollLeft = left
    el.dispatchEvent(new Event("scroll"))
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date("2026-11-19T10:00:00.000Z"))
    window.sessionStorage.clear()
    api.createExperimentSession.mockResolvedValue({ id: "s1", participantId: "P01" })
    api.submitQuestionAttempt.mockResolvedValue(undefined)
    api.finishExperimentSession.mockResolvedValue(undefined)
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
})

afterEach(() => {
    act(() => root.unmount())
    document.body.innerHTML = ""
    vi.clearAllMocks()
    vi.useRealTimers()
})

describe("useExperimentSession", () => {
    test("プロジェクト名が課題セットの projectName と一致するときだけ使える", () => {
        mount("別のプロジェクト")
        expect(session.available).toBe(false)
        expect(session.taskSets).toEqual([])

        mount("サンプルプロジェクト")
        expect(session.available).toBe(true)
        expect(session.taskSets.map((s) => s.id)).toEqual(["default"])
    })

    test("質問ごとに操作ログを区切り、前の質問の送信時刻から次の質問の計測を始める", async () => {
        const track = document.createElement("div")
        track.setAttribute("data-log-region", "timeline-track")
        const drawer = document.createElement("div")
        drawer.setAttribute("data-log-region", "experiment")
        const drawerButton = document.createElement("button")
        drawer.appendChild(drawerButton)
        document.body.append(track, drawer)

        mount()
        expect(session.phase).toBe("intro")

        await act(async () => {
            await session.start(" P01 ", PROFILE, "default")
        })
        expect(session.phase).toBe("answering")
        expect(session.current?.task.id).toBe("t1-q1")
        expect(api.createExperimentSession).toHaveBeenCalledWith(
            expect.objectContaining({
                participantId: "P01",
                rationaleView: "timeline",
                startedAt: "2026-11-19T10:00:00.000Z",
                projectName: "サンプルプロジェクト",
                profile: { affiliation: "芝浦工業大学 山崎研究室", grade: "修士1年", hasDesignWorkExperience: false, uiDesignYears: 1.5 },
            }),
        )

        // Q1: スクロール 2 回（間隔が空いている）とクリック 1 回。ドロワー内のクリックは数えない
        vi.setSystemTime(new Date("2026-11-19T10:00:01.000Z"))
        scrollIn(track, 100)
        vi.setSystemTime(new Date("2026-11-19T10:00:01.100Z"))
        scrollIn(track, 200)
        vi.setSystemTime(new Date("2026-11-19T10:00:05.000Z"))
        scrollIn(track, 150)
        track.click()
        drawerButton.click()

        vi.setSystemTime(new Date("2026-11-19T10:00:10.000Z"))
        await act(async () => {
            session.submit("回答 1", 4)
        })

        expect(api.submitQuestionAttempt).toHaveBeenCalledTimes(1)
        const [sessionId, q1] = api.submitQuestionAttempt.mock.calls[0] as [string, SubmitAttemptDto]
        expect(sessionId).toBe("s1")
        expect(q1).toMatchObject({
            taskId: "t1-q1",
            questionId: "t1-q1",
            questionIndex: 0,
            questionText: "ヘッダーの配色が決まった理由は何ですか？",
            expectedAnswer: "コントラストを確保するため",
            startedAt: "2026-11-19T10:00:00.000Z",
            submittedAt: "2026-11-19T10:00:10.000Z",
            answer: "回答 1",
            // 回答と一緒に選んだ自信度
            confidence: 4,
        })
        expect(q1.metrics).toMatchObject({ scrollCount: 2, scrollEventCount: 3, scrollDistance: 250, clickCount: 1 })
        expect(q1.metrics.byRegion["timeline-track"]).toMatchObject({ scroll: 2, click: 1 })
        expect(q1.events.map((e) => e.type)).toEqual(["scroll", "scroll", "click"])

        // Q2 は Q1 の送信時刻から始まり、Q1 の操作を含まない
        expect(session.current?.task.id).toBe("t1-q2")
        vi.setSystemTime(new Date("2026-11-19T10:00:20.000Z"))
        await act(async () => {
            session.submit("回答 2")
        })
        const q2 = api.submitQuestionAttempt.mock.calls[1][1] as SubmitAttemptDto
        // 自信度を渡さなければ未入力（null）
        expect(q2).toMatchObject({ questionId: "t1-q2", startedAt: "2026-11-19T10:00:10.000Z", confidence: null })
        expect(q2.events).toEqual([])
    })

    test("送信に失敗した回答は保持し、再送できる", async () => {
        mount()
        await act(async () => {
            await session.start("P02", PROFILE, "default")
        })
        api.submitQuestionAttempt.mockRejectedValueOnce(new Error("offline"))
        await act(async () => {
            session.submit("回答")
        })
        expect(session.pendingCount).toBe(1)
        expect(session.error).toContain("offline")
        // 失敗しても次の質問へ進む
        expect(session.current?.task.id).toBe("t1-q2")

        await act(async () => {
            session.retry()
        })
        expect(api.submitQuestionAttempt).toHaveBeenCalledTimes(2)
        expect(session.pendingCount).toBe(0)
        expect(session.error).toBeNull()
    })

    test("リロードしても同じ質問から再開し、page_reload を記録する", async () => {
        mount()
        await act(async () => {
            await session.start("P03", PROFILE, "default")
        })
        // リロード相当: いったん外してから付け直す
        act(() => root.unmount())
        root = createRoot(container)
        mount()
        expect(session.phase).toBe("answering")
        expect(session.lockedView).toBe("timeline")
        expect(session.current?.task.id).toBe("t1-q1")

        await act(async () => {
            session.submit("回答")
        })
        const q1 = api.submitQuestionAttempt.mock.calls[0][1] as SubmitAttemptDto
        expect(q1.events.map((e) => e.type)).toEqual(["page_reload"])
    })

    test("最後の質問を送信すると完了になり、セッションの終了を送る", async () => {
        mount()
        await act(async () => {
            await session.start("P04", PROFILE, "default")
        })
        const total = session.questions.length
        for (let i = 0; i < total; i++) {
            await act(async () => {
                session.submit(`回答 ${i + 1}`)
            })
        }
        expect(session.phase).toBe("finished")
        expect(api.submitQuestionAttempt).toHaveBeenCalledTimes(total)
        expect(api.finishExperimentSession).toHaveBeenCalledWith("s1")
    })
})
