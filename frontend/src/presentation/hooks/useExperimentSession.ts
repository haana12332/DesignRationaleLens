import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import type { Confidence, FlatQuestion, ParticipantProfile, TaskSet } from "@/domain/experiment"
import { TASK_SETS, aggregateSamples, flattenQuestions, taskSetsForProject } from "@/domain/experiment"
import type { RationaleView } from "@/domain/project"
import type { SubmitAttemptDto } from "@/infra/experimentApi"
import { createExperimentSession, finishExperimentSession, submitQuestionAttempt } from "@/infra/experimentApi"
import { EXPERIMENT_SAMPLES_PREFIX, EXPERIMENT_STATE_PREFIX, markTaskSetProgress } from "@/infra/participantStore"

import type { OperationLogger } from "./useOperationLogger"
import { removeSamples, useOperationLogger } from "./useOperationLogger"

export type ExperimentPhase = "intro" | "starting" | "answering" | "finished"

/** sessionStorage に保存する進行状態（リロード後に同じ質問から再開する） */
type StoredState = {
    phase: "answering" | "finished"
    sessionId: string
    participantId: string
    taskSetId: string
    rationaleView: RationaleView
    /** いま解いている質問の通し番号 */
    index: number
    /** いま解いている質問の計測開始時刻（ISO） */
    attemptStartedAt: string
    /** 未送信の回答 */
    pending: SubmitAttemptDto[]
    /** セッション終了を送信できたか */
    finishSent: boolean
}

export type ExperimentSession = {
    phase: ExperimentPhase
    /** このプロジェクトで出題する課題セット（projectName がプロジェクト名と一致するもの） */
    taskSets: TaskSet[]
    /** 課題ボタンを出すか（このプロジェクト向けの課題セットがある、または実験の途中） */
    available: boolean
    participantId: string | null
    taskSet: TaskSet | null
    questions: FlatQuestion[]
    current: FlatQuestion | null
    /** 実験中は、開始時に選んでいた表示方法に固定する（リロードで既定値に戻らないように） */
    lockedView: RationaleView | null
    /** 未送信の回答の数 */
    pendingCount: number
    sending: boolean
    error: string | null
    logger: OperationLogger
    start: (participantId: string, profile: ParticipantProfile, taskSetId: string) => Promise<void>
    /** 回答と、その回答への自信度（1〜5。未入力なら null）を送る */
    submit: (answer: string, confidence?: Confidence | null) => void
    retry: () => void
    downloadPending: () => void
    /** このプロジェクトの進行状態を消す（被験者情報は残す）。完了後に次の課題へ進むとき */
    nextTask: () => void
    /** このプロジェクトの進行状態を消す */
    reset: () => void
}

const stateKey = (projectId: string) => `${EXPERIMENT_STATE_PREFIX}${projectId}`
const samplesKey = (projectId: string, sessionId: string) => `${EXPERIMENT_SAMPLES_PREFIX}${projectId}.${sessionId}`

function loadState(projectId: string | undefined): StoredState | null {
    if (!projectId) return null
    try {
        const raw = window.sessionStorage.getItem(stateKey(projectId))
        return raw ? (JSON.parse(raw) as StoredState) : null
    } catch {
        return null
    }
}

function saveState(projectId: string, state: StoredState | null) {
    try {
        if (state) window.sessionStorage.setItem(stateKey(projectId), JSON.stringify(state))
        else window.sessionStorage.removeItem(stateKey(projectId))
    } catch (err) {
        console.warn("[useExperimentSession] 進行状態の保存に失敗:", err)
    }
}

function errorMessage(err: unknown): string {
    const body = (err as { body?: { error?: unknown } }).body
    if (body && typeof body.error === "string") return body.error
    return (err as Error).message || "通信に失敗しました"
}

/**
 * 被験者実験の進行（開始 → 各質問の回答 → 完了）と、質問ごとの操作ログの区切りを管理する。
 *
 * 1 問の計測範囲: 前の質問の「回答を送信」（1 問目は「課題を始める」）を押した時刻から、
 * その質問の「回答を送信」を押した時刻まで。
 */
export function useExperimentSession(
    projectId: string | undefined,
    projectName: string | null | undefined,
    pageView: RationaleView,
): ExperimentSession {
    const taskSets = useMemo(() => taskSetsForProject(TASK_SETS, projectName), [projectName])
    const [stored, setStored] = useState<StoredState | null>(() => loadState(projectId))
    const [starting, setStarting] = useState(false)
    const [sending, setSending] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const storedRef = useRef(stored)
    const sendingRef = useRef(false)

    const phase: ExperimentPhase = starting ? "starting" : stored?.phase ?? "intro"
    const logging = phase === "answering"
    const logger = useOperationLogger(
        logging,
        logging && projectId && stored ? samplesKey(projectId, stored.sessionId) : null,
    )

    const update = useCallback(
        (next: StoredState | null) => {
            storedRef.current = next
            setStored(next)
            if (projectId) saveState(projectId, next)
        },
        [projectId],
    )

    const taskSet = useMemo(
        () => (stored ? TASK_SETS.find((s) => s.id === stored.taskSetId) ?? null : null),
        [stored],
    )
    const questions = useMemo(() => (taskSet ? flattenQuestions(taskSet) : []), [taskSet])
    const current = stored?.phase === "answering" ? questions[stored.index] ?? null : null

    // ---- 未送信の回答を順に送る。すべて送れて完了していれば、セッション終了も送る ----
    const flushPending = useCallback(async () => {
        if (sendingRef.current) return
        sendingRef.current = true
        setSending(true)
        try {
            for (;;) {
                const s = storedRef.current
                if (!s) break
                const [head] = s.pending
                if (head) {
                    await submitQuestionAttempt(s.sessionId, head)
                    const latest = storedRef.current
                    if (!latest) break
                    update({ ...latest, pending: latest.pending.filter((p) => p.questionId !== head.questionId) })
                    continue
                }
                if (s.phase === "finished" && !s.finishSent) {
                    await finishExperimentSession(s.sessionId)
                    const latest = storedRef.current
                    if (latest) update({ ...latest, finishSent: true })
                }
                break
            }
            setError(null)
        } catch (err) {
            console.error("[useExperimentSession] 回答の送信に失敗:", err)
            setError(`回答を送信できませんでした（${errorMessage(err)}）。端末に保存してあるので、あとで再送できます。`)
        } finally {
            sendingRef.current = false
            setSending(false)
        }
    }, [update])

    // ---- リロード後の再開 ----
    const resumedRef = useRef(false)
    useEffect(() => {
        if (resumedRef.current) return
        resumedRef.current = true
        const s = storedRef.current
        if (!s) return
        if (s.phase === "answering") logger.recordEvent("page_reload")
        if (s.pending.length > 0 || (s.phase === "finished" && !s.finishSent)) void flushPending()
    }, [logger, flushPending])

    const start = useCallback(
        async (participantId: string, profile: ParticipantProfile, taskSetId: string) => {
            if (!projectId) return
            const set = taskSets.find((s) => s.id === taskSetId)
            if (!set) return
            // 「課題を始める」を押した時刻が 1 問目の計測開始
            const startedAt = new Date().toISOString()
            setStarting(true)
            setError(null)
            try {
                const session = await createExperimentSession({
                    participantId: participantId.trim(),
                    projectId,
                    rationaleView: pageView,
                    taskSetId,
                    projectName: set.projectName,
                    profile: { ...profile, affiliation: profile.affiliation.trim() },
                    userAgent: navigator.userAgent,
                    viewportW: window.innerWidth,
                    viewportH: window.innerHeight,
                    startedAt,
                })
                removeSamples(samplesKey(projectId, session.id))
                markTaskSetProgress(taskSetId, "in_progress")
                update({
                    phase: "answering",
                    sessionId: session.id,
                    participantId: session.participantId,
                    taskSetId,
                    rationaleView: pageView,
                    index: 0,
                    attemptStartedAt: startedAt,
                    pending: [],
                    finishSent: false,
                })
            } catch (err) {
                console.error("[useExperimentSession] セッションの作成に失敗:", err)
                setError(`課題を開始できませんでした（${errorMessage(err)}）`)
            } finally {
                setStarting(false)
            }
        },
        [projectId, taskSets, pageView, update],
    )

    const submit = useCallback(
        /** 回答と、その回答への自信度（1〜5）を送る */
        (answer: string, confidence: Confidence | null = null) => {
            const s = storedRef.current
            if (!s || s.phase !== "answering" || !projectId) return
            const q = questions[s.index]
            if (!q) return

            // 押した時刻で区切り、すぐ次の質問の計測を始める（送信の待ち時間を次の質問に含めない）
            const submittedMs = Date.now()
            const submittedAt = new Date(submittedMs).toISOString()
            const samples = logger.drain()
            const { events, metrics } = aggregateSamples(samples, Date.parse(s.attemptStartedAt))
            const payload: SubmitAttemptDto = {
                taskId: q.task.id,
                questionId: q.task.id,
                questionIndex: q.index,
                questionText: q.task.question,
                expectedAnswer: q.task.answer,
                startedAt: s.attemptStartedAt,
                submittedAt,
                answer,
                confidence,
                metrics,
                events,
            }
            const isLast = s.index + 1 >= questions.length
            if (isLast) {
                removeSamples(samplesKey(projectId, s.sessionId))
                markTaskSetProgress(s.taskSetId, "finished")
            }
            update({
                ...s,
                phase: isLast ? "finished" : "answering",
                index: isLast ? s.index : s.index + 1,
                attemptStartedAt: submittedAt,
                pending: [...s.pending.filter((p) => p.questionId !== payload.questionId), payload],
            })
            void flushPending()
        },
        [projectId, questions, logger, update, flushPending],
    )

    const retry = useCallback(() => void flushPending(), [flushPending])

    const downloadPending = useCallback(() => {
        const s = storedRef.current
        if (!s) return
        const blob = new Blob(
            [JSON.stringify({ sessionId: s.sessionId, participantId: s.participantId, attempts: s.pending }, null, 2)],
            { type: "application/json" },
        )
        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = `experiment_${s.participantId}_${s.sessionId}.json`
        a.click()
        URL.revokeObjectURL(url)
    }, [])

    const reset = useCallback(() => {
        const s = storedRef.current
        if (s && projectId) removeSamples(samplesKey(projectId, s.sessionId))
        logger.clear()
        setError(null)
        update(null)
    }, [projectId, logger, update])

    return {
        phase,
        taskSets,
        available: taskSets.length > 0 || stored !== null,
        participantId: stored?.participantId ?? null,
        taskSet,
        questions,
        current,
        lockedView: stored?.phase === "answering" ? stored.rationaleView : null,
        pendingCount: stored?.pending.length ?? 0,
        sending,
        error,
        logger,
        start,
        submit,
        retry,
        downloadPending,
        nextTask: reset,
        reset,
    }
}
