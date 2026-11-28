import { useQueryClient } from "@tanstack/react-query"
import { useState, useEffect, useRef } from "react"
import { useNavigate } from "react-router"

import type { RationaleView } from "@/domain/project"
import { RATIONALE_VIEW_LABEL, RATIONALE_VIEW_DESCRIPTION } from "@/domain/project"
import { paths } from "@/routes"
import { ApiError } from "@/infra/apiClient"
import { fetchProjects, createProject, deleteProject, type Project } from "@/infra/projectApi"
import { AppHeader } from "@/presentation/components/AppHeader"
import { ParticipantPanel } from "@/presentation/features/ParticipantPanel"
import * as styles from "./HomePage.css"

export function HomePage() {
    const navigate = useNavigate()
    const queryClient = useQueryClient()

    const [projects, setProjects] = useState<Project[]>([])
    const [loading, setLoading] = useState(true)

    // New Project モーダル
    const [showModal, setShowModal] = useState(false)
    const [projectName, setProjectName] = useState("")
    const [creating, setCreating] = useState(false)

    // 表示方法選択モーダル（プロジェクトを開くとき）
    const [openingProject, setOpeningProject] = useState<Project | null>(null)

    // 削除の確認モーダル。experimentSessionCount があるときは、実験ログも消えることの再確認
    const [deleting, setDeleting] = useState<{
        project: Project
        experimentSessionCount: number | null
        error: string | null
        busy: boolean
    } | null>(null)

    const inputRef = useRef<HTMLInputElement>(null)

    // プロジェクト一覧を取得
    useEffect(() => {
        fetchProjects()
            .then(setProjects)
            .catch(console.error)
            .finally(() => setLoading(false))
    }, [])

    // モーダルを開いたら input にフォーカス
    useEffect(() => {
        if (showModal) {
            setTimeout(() => inputRef.current?.focus(), 0)
        }
    }, [showModal])

    function openModal() {
        setProjectName("")
        setShowModal(true)
    }

    function closeModal() {
        setShowModal(false)
        setProjectName("")
    }

    async function handleCreate() {
        const trimmed = projectName.trim()
        if (!trimmed || creating) return

        setCreating(true)
        try {
            const created = await createProject(trimmed)
            setProjects((prev) => [created, ...prev])
            // 共通ヘッダーのプロジェクト名にも反映する
            void queryClient.invalidateQueries({ queryKey: ["projects"] })
            closeModal()
        } catch (err) {
            console.error(err)
        } finally {
            setCreating(false)
        }
    }

    function openDeleteDialog(project: Project) {
        setDeleting({ project, experimentSessionCount: null, error: null, busy: false })
    }

    async function handleDelete() {
        if (!deleting || deleting.busy) return
        const { project, experimentSessionCount } = deleting
        setDeleting({ ...deleting, busy: true, error: null })
        try {
            // 実験ログがあると分かったうえで押したときだけ、ログごと消す
            await deleteProject(project.id, { force: experimentSessionCount !== null })
            setProjects((prev) => prev.filter((p) => p.id !== project.id))
            void queryClient.invalidateQueries({ queryKey: ["projects"] })
            setDeleting(null)
        } catch (err) {
            const body = err instanceof ApiError ? (err.body as { error?: string; experimentSessionCount?: number } | undefined) : undefined
            if (err instanceof ApiError && err.status === 409 && typeof body?.experimentSessionCount === "number") {
                setDeleting({ project, experimentSessionCount: body.experimentSessionCount, error: null, busy: false })
                return
            }
            if (err instanceof ApiError && err.status === 404) {
                // すでに消えている
                setProjects((prev) => prev.filter((p) => p.id !== project.id))
                setDeleting(null)
                return
            }
            console.error(err)
            setDeleting({
                project,
                experimentSessionCount,
                busy: false,
                error: `削除できませんでした（${body?.error ?? (err as Error).message}）`,
            })
        }
    }

    return (
        <div className={styles.page}>
            <AppHeader
                actions={
                    <button className={styles.primaryButton} onClick={openModal}>
                        + New Project
                    </button>
                }
            />

            {/* メインコンテンツ */}
            <main className={styles.content}>
                {/* 被験者情報（1 回だけ入力し、全課題で使う） */}
                <ParticipantPanel />

                <p className={styles.sectionLabel}>Projects</p>

                {loading ? (
                    <p className={styles.mutedText}>読み込み中...</p>
                ) : projects.length === 0 ? (
                    <div className={styles.emptyState}>
                        <p className={styles.mutedText}>プロジェクトがありません</p>
                        <button className={styles.primaryButton} onClick={openModal}>
                            + New Project
                        </button>
                    </div>
                ) : (
                    <div className={styles.projectGrid}>
                        {projects.map((project) => (
                            <div
                                key={project.id}
                                className={styles.projectCard}
                                onClick={() => setOpeningProject(project)}
                            >
                                <div className={styles.projectCardHeader}>
                                    <p className={styles.projectName}>{project.name}</p>
                                    <button
                                        className={styles.deleteIconButton}
                                        aria-label={`${project.name} を削除`}
                                        title="削除"
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            openDeleteDialog(project)
                                        }}
                                    >
                                        🗑
                                    </button>
                                </div>
                                <p className={styles.projectDate}>
                                    {new Date(project.createdAt).toLocaleDateString("ja-JP")}
                                </p>
                            </div>
                        ))}
                    </div>
                )}
            </main>

            {/* 表示方法選択モーダル（プロジェクトを開くとき） */}
            {openingProject && (
                <div className={styles.overlay} onClick={() => setOpeningProject(null)}>
                    <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
                        <p className={styles.dialogTitle}>{openingProject.name}</p>
                        <p className={styles.viewSelectLabel}>設計根拠の表示方法を選んでください</p>
                        <div className={styles.viewSelectGrid}>
                            {(Object.keys(RATIONALE_VIEW_LABEL) as RationaleView[]).map((view) => (
                                <button
                                    key={view}
                                    className={styles.viewSelectCard}
                                    onClick={() => {
                                        navigate(paths.design(openingProject.id), {
                                            state: { rationaleView: view } satisfies { rationaleView: RationaleView },
                                        })
                                    }}
                                >
                                    <span className={styles.viewSelectName}>{RATIONALE_VIEW_LABEL[view]}</span>
                                    <span className={styles.viewSelectDesc}>{RATIONALE_VIEW_DESCRIPTION[view]}</span>
                                </button>
                            ))}
                        </div>
                        <div className={styles.dialogActions}>
                            <button className={styles.ghostButton} onClick={() => setOpeningProject(null)}>
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* 削除の確認モーダル */}
            {deleting && (
                <div className={styles.overlay} onClick={() => !deleting.busy && setDeleting(null)}>
                    <div className={styles.dialog} onClick={(e) => e.stopPropagation()} role="alertdialog" aria-modal="true">
                        <p className={styles.dialogTitle}>「{deleting.project.name}」を削除しますか？</p>
                        <p className={styles.deleteMessage}>
                            取り込んだ GUI 成果物・設計根拠・要件・プロトタイプ設定もすべて削除されます。元に戻せません。
                        </p>
                        {deleting.experimentSessionCount !== null && (
                            <p className={styles.deleteWarning}>
                                このプロジェクトには被験者実験のログが {deleting.experimentSessionCount} 件あります。
                                削除するとログ（回答・操作記録）も消えます。必要なら先に CSV を書き出してください。
                            </p>
                        )}
                        {deleting.error && <p className={styles.deleteWarning}>{deleting.error}</p>}
                        <div className={styles.dialogActions}>
                            <button className={styles.ghostButton} disabled={deleting.busy} onClick={() => setDeleting(null)}>
                                Cancel
                            </button>
                            <button className={styles.dangerButton} disabled={deleting.busy} onClick={handleDelete}>
                                {deleting.busy
                                    ? "削除中..."
                                    : deleting.experimentSessionCount !== null
                                      ? "実験ログも含めて削除"
                                      : "削除"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* New Project モーダル */}
            {showModal && (
                <div className={styles.overlay} onClick={closeModal}>
                    <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
                        <p className={styles.dialogTitle}>New Project</p>

                        <input
                            ref={inputRef}
                            className={styles.input}
                            type="text"
                            placeholder="Project name"
                            value={projectName}
                            onChange={(e) => setProjectName(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === "Enter") handleCreate()
                                if (e.key === "Escape") closeModal()
                            }}
                        />

                        <div className={styles.dialogActions}>
                            <button className={styles.ghostButton} onClick={closeModal}>
                                Cancel
                            </button>
                            <button
                                className={styles.primaryButton}
                                disabled={!projectName.trim() || creating}
                                onClick={handleCreate}
                            >
                                {creating ? "作成中..." : "Create"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
