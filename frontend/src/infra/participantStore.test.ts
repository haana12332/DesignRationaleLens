import { afterEach, describe, expect, test } from "vitest"

import {
    clearAllExperimentStates,
    clearParticipant,
    loadParticipant,
    markTaskSetProgress,
    saveParticipant,
    summarizeExperimentStates,
} from "./participantStore"

const profile = { affiliation: " A大学 ", grade: "学部4年", hasDesignWorkExperience: true, uiDesignYears: 2 } as const

afterEach(() => {
    clearParticipant()
    window.sessionStorage.clear()
})

describe("participantStore", () => {
    test("保存した被験者を読み出せ、消すと null に戻る", () => {
        expect(loadParticipant()).toBeNull()
        saveParticipant(" P01 ", profile)
        const p = loadParticipant()!
        expect(p.participantId).toBe("P01")
        expect(p.profile.affiliation).toBe("A大学")
        expect(p.progress).toEqual({})
        // 内容が同じなら同じオブジェクト（useSyncExternalStore 用）
        expect(loadParticipant()).toBe(p)
        clearParticipant()
        expect(loadParticipant()).toBeNull()
    })

    test("進み具合を記録し、完了を途中で上書きしない", () => {
        saveParticipant("P01", profile)
        markTaskSetProgress("A", "in_progress")
        markTaskSetProgress("B", "finished")
        markTaskSetProgress("B", "in_progress")
        expect(loadParticipant()!.progress).toEqual({ A: "in_progress", B: "finished" })
    })

    test("被験者が未登録なら進み具合は記録しない", () => {
        markTaskSetProgress("A", "finished")
        expect(loadParticipant()).toBeNull()
    })

    test("課題の進行状態をまとめ、実験のキーだけを消す", () => {
        const s = window.sessionStorage
        s.setItem("drl.experiment.state.p1", JSON.stringify({ phase: "answering", pending: [{}, {}] }))
        s.setItem("drl.experiment.state.p2", JSON.stringify({ phase: "finished", pending: [{}] }))
        s.setItem("drl.experiment.samples.p1.s1", "[]")
        s.setItem("other.key", "keep")
        expect(summarizeExperimentStates()).toEqual({ pendingCount: 3, answeringCount: 1 })
        clearAllExperimentStates()
        expect(s.length).toBe(1)
        expect(s.getItem("other.key")).toBe("keep")
    })
})
