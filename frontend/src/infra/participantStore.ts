import type { Participant, ParticipantProfile, TaskSetProgress } from "@/domain/experiment"

/**
 * いま実験中の被験者を端末（localStorage）に保存する。
 * ホームで 1 回入力すれば、その被験者の全課題で使い回せる。「終了」で消す。
 */
const PARTICIPANT_KEY = "drl.experiment.participant"

/** 課題の進行状態（useExperimentSession が sessionStorage に保存する）のキーの接頭辞 */
export const EXPERIMENT_STATE_PREFIX = "drl.experiment.state."
/** 課題中の操作ログのキーの接頭辞 */
export const EXPERIMENT_SAMPLES_PREFIX = "drl.experiment.samples."

const listeners = new Set<() => void>()
/** useSyncExternalStore 用に、同じ内容なら同じオブジェクトを返す */
let cachedRaw: string | null = null
let cachedValue: Participant | null = null

function local(): Storage | null {
    try {
        return window.localStorage
    } catch {
        return null
    }
}

function session(): Storage | null {
    try {
        return window.sessionStorage
    } catch {
        return null
    }
}

function emit() {
    for (const l of listeners) l()
}

export function loadParticipant(): Participant | null {
    let raw: string | null
    try {
        raw = local()?.getItem(PARTICIPANT_KEY) ?? null
    } catch {
        raw = null
    }
    if (raw === cachedRaw) return cachedValue
    cachedRaw = raw
    try {
        cachedValue = raw ? (JSON.parse(raw) as Participant) : null
    } catch {
        cachedValue = null
    }
    return cachedValue
}

function write(p: Participant | null) {
    try {
        const s = local()
        if (p) s?.setItem(PARTICIPANT_KEY, JSON.stringify(p))
        else s?.removeItem(PARTICIPANT_KEY)
    } catch (err) {
        console.warn("[participantStore] 被験者情報の保存に失敗:", err)
    }
    emit()
}

/** 被験者を登録する（進み具合は空から始める） */
export function saveParticipant(participantId: string, profile: ParticipantProfile): Participant {
    const p: Participant = {
        participantId: participantId.trim(),
        profile: { ...profile, affiliation: profile.affiliation.trim() },
        registeredAt: new Date().toISOString(),
        progress: {},
    }
    write(p)
    return p
}

export function clearParticipant() {
    write(null)
}

/** 課題セットの進み具合を記録する。完了したものを「途中」に戻さない */
export function markTaskSetProgress(taskSetId: string, status: TaskSetProgress) {
    const p = loadParticipant()
    if (!p) return
    if (p.progress[taskSetId] === "finished" && status !== "finished") return
    write({ ...p, progress: { ...p.progress, [taskSetId]: status } })
}

export function subscribeParticipant(listener: () => void): () => void {
    listeners.add(listener)
    // 別タブでの変更
    const onStorage = (e: StorageEvent) => {
        if (e.key === null || e.key === PARTICIPANT_KEY) listener()
    }
    window.addEventListener("storage", onStorage)
    return () => {
        listeners.delete(listener)
        window.removeEventListener("storage", onStorage)
    }
}

export type ExperimentStateSummary = {
    /** 未送信の回答の数 */
    pendingCount: number
    /** 回答の途中で止まっている課題の数 */
    answeringCount: number
}

function experimentKeys(s: Storage): string[] {
    const keys: string[] = []
    for (let i = 0; i < s.length; i++) {
        const k = s.key(i)
        if (k && (k.startsWith(EXPERIMENT_STATE_PREFIX) || k.startsWith(EXPERIMENT_SAMPLES_PREFIX))) keys.push(k)
    }
    return keys
}

/** この端末に残っている課題の進行状態をまとめる（「終了」の確認に使う） */
export function summarizeExperimentStates(): ExperimentStateSummary {
    const s = session()
    const summary: ExperimentStateSummary = { pendingCount: 0, answeringCount: 0 }
    if (!s) return summary
    for (const k of experimentKeys(s)) {
        if (!k.startsWith(EXPERIMENT_STATE_PREFIX)) continue
        try {
            const state = JSON.parse(s.getItem(k) ?? "null") as { phase?: string; pending?: unknown[] } | null
            if (!state) continue
            summary.pendingCount += Array.isArray(state.pending) ? state.pending.length : 0
            if (state.phase === "answering") summary.answeringCount += 1
        } catch {
            // 壊れた値は数えない
        }
    }
    return summary
}

/** この端末に残っている課題の進行状態と操作ログをすべて消す（次の被験者のため） */
export function clearAllExperimentStates() {
    const s = session()
    if (!s) return
    for (const k of experimentKeys(s)) {
        try {
            s.removeItem(k)
        } catch {
            // 無視
        }
    }
}
