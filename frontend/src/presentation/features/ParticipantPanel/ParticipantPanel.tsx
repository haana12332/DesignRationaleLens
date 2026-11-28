import { useState } from "react"

import type { TaskSetProgress } from "@/domain/experiment"
import { TASK_SETS } from "@/domain/experiment"
import type { ExperimentStateSummary } from "@/infra/participantStore"
import {
    clearAllExperimentStates,
    clearParticipant,
    saveParticipant,
    summarizeExperimentStates,
} from "@/infra/participantStore"
import { ParticipantForm } from "@/presentation/features/ParticipantForm"
import { useParticipant } from "@/presentation/hooks/useParticipant"

import * as styles from "./ParticipantPanel.css"

const STATUS_LABEL: Record<TaskSetProgress | "todo", string> = {
    finished: "完了 ✓",
    in_progress: "途中",
    todo: "未着手",
}

const STATUS_CLASS: Record<TaskSetProgress | "todo", string> = {
    finished: styles.badgeFinished,
    in_progress: styles.badgeInProgress,
    todo: styles.badgeTodo,
}

/**
 * ホーム画面の「被験者」欄。
 * 被験者情報をここで 1 回だけ入力し、その被験者の全課題で使う。終わったら「終了」で消す。
 */
export function ParticipantPanel() {
    const participant = useParticipant()
    // 終了の確認ダイアログ（開いたときの端末の状態）
    const [ending, setEnding] = useState<ExperimentStateSummary | null>(null)

    if (!participant) {
        return (
            <section className={styles.panel} aria-label="被験者">
                <div>
                    <p className={styles.title}>被験者情報</p>
                    <p className={styles.note}>
                        はじめに、あなたについて教えてください。ここで入力した情報は、この後のすべての課題で使います。
                    </p>
                </div>
                <ParticipantForm onSubmit={(id, profile) => saveParticipant(id, profile)} />
            </section>
        )
    }

    const statuses = TASK_SETS.map((s) => ({ set: s, status: participant.progress[s.id] ?? "todo" }))
    const finishedCount = statuses.filter((s) => s.status === "finished").length
    const unfinishedCount = statuses.length - finishedCount
    const { profile } = participant

    function handleEnd() {
        clearAllExperimentStates()
        clearParticipant()
        setEnding(null)
    }

    return (
        <section className={styles.panel} aria-label="被験者">
            <div className={styles.header}>
                <div>
                    <p className={styles.title}>実験中の被験者</p>
                    <span className={styles.participantId}>{participant.participantId}</span>
                    <p className={styles.profile}>
                        {profile.affiliation} ／ {profile.grade} ／ デザイン業務経験 {profile.hasDesignWorkExperience ? "あり" : "なし"} ／ UI 設計 {profile.uiDesignYears} 年
                    </p>
                </div>
                <button type="button" className={styles.endButton} onClick={() => setEnding(summarizeExperimentStates())}>
                    この被験者の実験を終了
                </button>
            </div>

            {statuses.length > 0 && (
                <>
                    <p className={styles.progressHeading}>
                        課題の進み具合（{finishedCount} / {statuses.length} 完了）
                    </p>
                    <ul className={styles.progressList}>
                        {statuses.map(({ set, status }) => (
                            <li key={set.id} className={styles.progressItem} data-status={status}>
                                <span className={styles.progressName} title={`プロジェクト: ${set.projectName}`}>
                                    {set.label}
                                </span>
                                <span className={STATUS_CLASS[status]}>{STATUS_LABEL[status]}</span>
                            </li>
                        ))}
                    </ul>
                </>
            )}

            {ending && (
                <div className={styles.overlay} onClick={() => setEnding(null)}>
                    <div className={styles.dialog} onClick={(e) => e.stopPropagation()} role="alertdialog" aria-modal="true">
                        <p className={styles.title}>被験者「{participant.participantId}」の実験を終了しますか？</p>
                        <p className={styles.note}>
                            この端末に保存している被験者情報と課題の進行状態を消し、次の被験者の入力画面に戻ります。送信済みの回答は消えません。
                        </p>
                        {(unfinishedCount > 0 || ending.pendingCount > 0 || ending.answeringCount > 0) && (
                            <p className={styles.warning}>
                                {unfinishedCount > 0 && <>まだ完了していない課題セットが {unfinishedCount} 件あります。<br /></>}
                                {ending.answeringCount > 0 && <>回答の途中の課題が {ending.answeringCount} 件あります。<br /></>}
                                {ending.pendingCount > 0 && (
                                    <>未送信の回答が {ending.pendingCount} 件あります。終了すると失われます。先にそのプロジェクトを開いて再送してください。</>
                                )}
                            </p>
                        )}
                        <div className={styles.dialogActions}>
                            <button type="button" className={styles.ghostButton} onClick={() => setEnding(null)}>
                                キャンセル
                            </button>
                            <button type="button" className={styles.endButton} onClick={handleEnd}>
                                終了する
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </section>
    )
}
