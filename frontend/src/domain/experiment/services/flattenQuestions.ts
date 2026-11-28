import type { FlatQuestion, TaskSet } from "../entities/Experiment"

/** 課題セットの課題に、出題順の通し番号を振る */
export function flattenQuestions(taskSet: TaskSet): FlatQuestion[] {
    return taskSet.tasks.map((task, index) => ({ index, task }))
}

/**
 * そのプロジェクトで出題する課題セット。projectName がプロジェクト名（projects.name）と一致するものだけ。
 * 前後の空白は無視し、それ以外は完全一致で比べる。
 */
export function taskSetsForProject(taskSets: readonly TaskSet[], projectName: string | null | undefined): TaskSet[] {
    const name = projectName?.trim()
    if (!name) return []
    return taskSets.filter((s) => s.projectName.trim() === name)
}

/**
 * 課題セットの定義の誤りを返す（空なら問題なし）。
 * 課題 ID・質問 ID が重複すると DB 上で区別できなくなるので、開発中に気づけるようにする。
 */
export function validateTaskSet(taskSet: TaskSet): string[] {
    const errors: string[] = []
    const taskIds = new Set<string>()
    if (taskSet.projectName.trim() === "") errors.push(`課題セット ${taskSet.id} に projectName がありません`)
    if (taskSet.tasks.length === 0) errors.push(`課題セット ${taskSet.id} に課題がありません`)
    taskSet.tasks.forEach((task, i) => {
        if (task.id.trim() === "") errors.push(`${i + 1} 番目の課題に id がありません`)
        else if (taskIds.has(task.id)) errors.push(`課題 ID が重複しています: ${task.id}`)
        taskIds.add(task.id)
        if (task.question.trim() === "") errors.push(`課題 ${task.id || i + 1} に質問文がありません`)
    })
    return errors
}
