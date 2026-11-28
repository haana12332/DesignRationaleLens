import type { AttemptMetrics, Confidence, OperationEvent, ParticipantProfile } from "@/domain/experiment"
import type { RationaleView } from "@/domain/project"

import { apiClient } from "./apiClient"

export type ExperimentSession = {
    id: string
    participantId: string
    projectId: string
    rationaleView: RationaleView
    taskSetId: string
    projectName: string | null
    profile: ParticipantProfile | null
    startedAt: string
    finishedAt: string | null
}

export type CreateSessionDto = {
    participantId: string
    projectId: string
    rationaleView: RationaleView
    taskSetId: string
    /** どのプロジェクトに対する質問か（課題セットの projectName） */
    projectName: string
    profile: ParticipantProfile
    userAgent: string
    viewportW: number
    viewportH: number
    startedAt: string
}

/** 1 問分の送信内容（回答・集計値・イベント列） */
export type SubmitAttemptDto = {
    taskId: string
    questionId: string
    questionIndex: number
    /** 出題した質問文。回答と同じ行に保存し、質問と回答を 1 対 1 で対応させる */
    questionText: string
    /** 正解（模範解答）。採点用 */
    expectedAnswer: string
    startedAt: string
    submittedAt: string
    answer: string
    /** 回答への自信度（1〜5）。未入力なら null */
    confidence: Confidence | null
    metrics: AttemptMetrics
    events: OperationEvent[]
}

export async function createExperimentSession(dto: CreateSessionDto): Promise<ExperimentSession> {
    return apiClient.post<ExperimentSession>("/experiment/sessions", dto)
}

export async function submitQuestionAttempt(sessionId: string, dto: SubmitAttemptDto): Promise<void> {
    await apiClient.post<unknown>(`/experiment/sessions/${sessionId}/attempts`, dto)
}

export async function finishExperimentSession(sessionId: string): Promise<void> {
    await apiClient.patch<unknown>(`/experiment/sessions/${sessionId}/finish`)
}
