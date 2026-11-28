import { useState } from "react"
import { useNavigate } from "react-router"

import type { Confidence } from "@/domain/experiment"
import { CONFIDENCE_LEVELS, EXPERIMENT_REGION } from "@/domain/experiment"
import type { RationaleView } from "@/domain/project"
import { RATIONALE_VIEW_LABEL } from "@/domain/project"
import type { ExperimentSession } from "@/presentation/hooks/useExperimentSession"
import { useParticipant } from "@/presentation/hooks/useParticipant"
import { paths } from "@/routes"

import * as styles from "./ExperimentDrawer.css"

type Props = {
    experiment: ExperimentSession
    /** 実験で使う表示方法（開始画面で確認のために出す） */
    rationaleView: RationaleView
}

/**
 * 被験者実験の課題ドロワー。右下のボタンで右から開く。
 * この中の操作（入力・ボタン）は操作ログに含めない（data-log-region="experiment"）。
 */
export function ExperimentDrawer({ experiment, rationaleView }: Props) {
    const [open, setOpen] = useState(false)

    function toggle() {
        const next = !open
        setOpen(next)
        experiment.logger.recordEvent(next ? "drawer_open" : "drawer_close", { region: EXPERIMENT_REGION })
    }

    const { phase, current, questions } = experiment
    // このプロジェクト向けの課題セットがなければ、課題ボタンを出さない
    if (!experiment.available) return null
    const fabLabel =
        phase === "answering" && current
            ? `質問 ${current.index + 1} / ${questions.length}`
            : phase === "finished"
              ? "課題 完了"
              : "課題"

    return (
        <div data-log-region={EXPERIMENT_REGION}>
            <button
                type="button"
                className={`${styles.fab} ${open ? styles.fabShifted : ""}`}
                onClick={toggle}
                aria-expanded={open}
                aria-controls="experiment-drawer"
            >
                {open ? "閉じる" : fabLabel}
                {experiment.pendingCount > 0 && (
                    <span className={styles.fabBadge} title="未送信の回答">{experiment.pendingCount}</span>
                )}
            </button>

            <aside
                id="experiment-drawer"
                className={`${styles.drawer} ${open ? styles.drawerOpen : ""}`}
                aria-hidden={!open}
            >
                <div className={styles.header}>
                    <h2 className={styles.headerTitle}>課題</h2>
                    <button type="button" className={styles.closeButton} onClick={toggle} aria-label="閉じる">
                        ×
                    </button>
                </div>

                {phase === "intro" || phase === "starting" ? (
                    <IntroView experiment={experiment} rationaleView={rationaleView} />
                ) : phase === "answering" && current ? (
                    // 質問が変わったら入力欄を作り直す
                    <QuestionView key={current.task.id} experiment={experiment} />
                ) : (
                    <FinishedView experiment={experiment} />
                )}
            </aside>
        </div>
    )
}

function ErrorBanner({ message }: { message: string | null }) {
    return message ? <div className={styles.errorBanner} role="alert">{message}</div> : null
}

function IntroView({ experiment, rationaleView }: Props) {
    const navigate = useNavigate()
    const participant = useParticipant()
    // まだ終えていない最初の課題セットを初期値にする
    const [taskSetId, setTaskSetId] = useState(
        () =>
            (experiment.taskSets.find((s) => participant?.progress[s.id] !== "finished") ?? experiment.taskSets[0])?.id ?? "",
    )

    if (!participant) {
        return (
            <>
                <div className={styles.body}>
                    <div className={styles.warnBanner} role="alert">
                        被験者情報が入力されていません。ホーム画面で入力してから、もう一度このプロジェクトを開いてください。
                    </div>
                </div>
                <div className={styles.footer}>
                    <button type="button" className={styles.btnPrimary} onClick={() => navigate(paths.home())}>
                        ホームで被験者情報を入力する
                    </button>
                </div>
            </>
        )
    }

    const canStart = taskSetId !== "" && experiment.phase !== "starting"
    const progressLabel = (id: string) =>
        participant.progress[id] === "finished" ? "（完了）" : participant.progress[id] === "in_progress" ? "（途中）" : ""

    function handleStart() {
        if (!canStart || !participant) return
        void experiment.start(participant.participantId, participant.profile, taskSetId)
    }

    return (
        <>
            <div className={styles.body}>
                <p className={styles.note}>
                    「課題を始める」を押すと最初の質問が表示され、その時点から操作の記録が始まります。
                </p>
                <div className={styles.field}>
                    <span className={styles.label}>被験者 ID</span>
                    <span className={styles.readonlyValue}>{participant.participantId}</span>
                </div>
                {experiment.taskSets.length > 1 ? (
                    <label className={styles.field}>
                        <span className={styles.label}>課題セット</span>
                        <select className={styles.input} value={taskSetId} onChange={(e) => setTaskSetId(e.target.value)}>
                            {experiment.taskSets.map((s) => (
                                <option key={s.id} value={s.id}>{s.label}{progressLabel(s.id)}</option>
                            ))}
                        </select>
                    </label>
                ) : (
                    experiment.taskSets[0] && (
                        <div className={styles.field}>
                            <span className={styles.label}>課題セット</span>
                            <span className={styles.readonlyValue}>
                                {experiment.taskSets[0].label}{progressLabel(experiment.taskSets[0].id)}
                            </span>
                        </div>
                    )
                )}
                {participant.progress[taskSetId] === "finished" && (
                    <div className={styles.warnBanner}>この課題セットはすでに完了しています。もう一度行うと、別の記録として保存されます。</div>
                )}
                <div className={styles.field}>
                    <span className={styles.label}>表示方法</span>
                    <span className={styles.readonlyValue}>{RATIONALE_VIEW_LABEL[rationaleView]}</span>
                </div>
                <ErrorBanner message={experiment.error} />
            </div>
            <div className={styles.footer}>
                <button
                    type="button"
                    className={styles.btnPrimary}
                    disabled={!canStart}
                    onClick={handleStart}
                >
                    {experiment.phase === "starting" ? "開始しています…" : "課題を始める"}
                </button>
            </div>
        </>
    )
}

function QuestionView({ experiment }: { experiment: ExperimentSession }) {
    const [answer, setAnswer] = useState("")
    // 回答への自信度（5 段階）。回答と一緒に必ず選んでもらう
    const [confidence, setConfidence] = useState<Confidence | null>(null)
    const current = experiment.current!
    const total = experiment.questions.length

    return (
        <>
            <div className={styles.body}>
                <div className={styles.field}>
                    <span className={styles.progress}>全 {total} 問中 {current.index + 1} 問目</span>
                    <div className={styles.progressBar}>
                        <div className={styles.progressFill} style={{ width: `${(current.index / total) * 100}%` }} />
                    </div>
                </div>

                <div className={styles.field}>
                    <p className={styles.questionLabel}>質問 {current.index + 1}</p>
                    <p className={styles.questionText}>{current.task.question}</p>
                </div>

                <label className={styles.field}>
                    <span className={styles.label}>回答（自由記述）</span>
                    <textarea
                        className={styles.textarea}
                        value={answer}
                        onChange={(e) => setAnswer(e.target.value)}
                        placeholder="見つけた情報をもとに回答してください"
                    />
                </label>

                <fieldset className={styles.fieldset} data-confidence>
                    <legend className={styles.label}>この回答にどれくらい自信がありますか？</legend>
                    <div className={styles.confidenceScale} role="radiogroup" aria-label="回答への自信度">
                        {CONFIDENCE_LEVELS.map((level) => (
                            <label
                                key={level.value}
                                className={`${styles.confidenceOption} ${confidence === level.value ? styles.confidenceOptionChecked : ""}`}
                            >
                                <input
                                    type="radio"
                                    name={`confidence-${current.task.id}`}
                                    value={level.value}
                                    checked={confidence === level.value}
                                    onChange={() => setConfidence(level.value)}
                                    className={styles.confidenceInput}
                                />
                                <span className={styles.confidenceValue}>{level.value}</span>
                                <span className={styles.confidenceText}>{level.label}</span>
                            </label>
                        ))}
                    </div>
                </fieldset>

                <p className={styles.note}>このパネルを閉じて画面を操作し、情報を探してください。</p>
                <ErrorBanner message={experiment.error} />
            </div>
            <div className={styles.footer}>
                <button
                    type="button"
                    className={styles.btnPrimary}
                    disabled={answer.trim() === "" || confidence === null}
                    title={confidence === null ? "自信度を選んでください" : undefined}
                    onClick={() => experiment.submit(answer, confidence)}
                >
                    {current.index + 1 === total ? "回答を送信して終了" : "回答を送信して次へ"}
                </button>
            </div>
        </>
    )
}

function FinishedView({ experiment }: { experiment: ExperimentSession }) {
    const navigate = useNavigate()
    const hasPending = experiment.pendingCount > 0

    function handleNext() {
        if (hasPending) return
        experiment.nextTask()
        navigate(paths.home())
    }

    return (
        <>
            <div className={styles.body}>
                <p className={styles.questionText}>この課題は終わりました。ご協力ありがとうございました。</p>
                {hasPending && (
                    <div className={styles.warnBanner}>
                        未送信の回答が {experiment.pendingCount} 件あります。
                        {experiment.sending ? "送信しています…" : "「再送する」を押してください。"}
                    </div>
                )}
                <ErrorBanner message={experiment.error} />
            </div>
            <div className={styles.footer}>
                {hasPending && (
                    <>
                        <button
                            type="button"
                            className={styles.btnPrimary}
                            disabled={experiment.sending}
                            onClick={experiment.retry}
                        >
                            再送する
                        </button>
                        <button type="button" className={styles.btnSecondary} onClick={experiment.downloadPending}>
                            未送信分を JSON で保存
                        </button>
                    </>
                )}
                <button
                    type="button"
                    className={hasPending ? styles.btnSecondary : styles.btnPrimary}
                    disabled={hasPending}
                    title={hasPending ? "未送信の回答を送ってから進んでください" : undefined}
                    onClick={handleNext}
                >
                    ホームへ戻って次の課題へ
                </button>
            </div>
        </>
    )
}
