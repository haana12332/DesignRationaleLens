import { describe, expect, test } from "vitest"

import type { TaskSet } from "../entities/Experiment"
import { TASK_SETS } from "../taskSets"
import { flattenQuestions, taskSetsForProject, validateTaskSet } from "./flattenQuestions"

const SET: TaskSet = {
    id: "s",
    label: "s",
    projectName: "p",
    tasks: [
        { id: "a", question: "A", answer: "" },
        { id: "b", question: "B", answer: "正解" },
        { id: "c", question: "C", answer: "" },
    ],
}

describe("flattenQuestions", () => {
    test("課題の順に通し番号を振る", () => {
        expect(flattenQuestions(SET).map((q) => [q.index, q.task.id])).toEqual([
            [0, "a"],
            [1, "b"],
            [2, "c"],
        ])
    })
})

describe("taskSetsForProject", () => {
    const sets: TaskSet[] = [
        { ...SET, id: "a", projectName: "ECサイト" },
        { ...SET, id: "b", projectName: " ECサイト " },
        { ...SET, id: "c", projectName: "予約アプリ" },
    ]

    test("プロジェクト名と一致する課題セットだけ返す（前後の空白は無視）", () => {
        expect(taskSetsForProject(sets, "ECサイト").map((s) => s.id)).toEqual(["a", "b"])
        expect(taskSetsForProject(sets, "予約アプリ ").map((s) => s.id)).toEqual(["c"])
    })

    test("一致しない・名前が分からないときは空", () => {
        expect(taskSetsForProject(sets, "ECサイト2")).toEqual([])
        expect(taskSetsForProject(sets, "ecサイト")).toEqual([])
        expect(taskSetsForProject(sets, undefined)).toEqual([])
        expect(taskSetsForProject(sets, "")).toEqual([])
    })
})

describe("validateTaskSet", () => {
    test("正しい定義なら誤りなし", () => {
        expect(validateTaskSet(SET)).toEqual([])
    })

    test("id の空・重複、質問文の空、課題なしを見つける", () => {
        const bad: TaskSet = {
            id: "bad",
            label: "bad",
            projectName: "",
            tasks: [
                { id: "", question: "Q", answer: "" },
                { id: "x", question: "Q", answer: "" },
                { id: "x", question: " ", answer: "" },
            ],
        }
        expect(validateTaskSet(bad)).toEqual([
            "課題セット bad に projectName がありません",
            "1 番目の課題に id がありません",
            "課題 ID が重複しています: x",
            "課題 x に質問文がありません",
        ])
        expect(validateTaskSet({ ...SET, tasks: [] })).toEqual(["課題セット s に課題がありません"])
    })

    test("同梱の課題セットはすべて正しい（課題セット ID も一意）", () => {
        const ids = TASK_SETS.map((s) => s.id)
        expect(new Set(ids).size).toBe(ids.length)
        for (const set of TASK_SETS) expect(validateTaskSet(set)).toEqual([])
    })
})
