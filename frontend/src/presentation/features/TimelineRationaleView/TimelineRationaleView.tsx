import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"

import type { Rationale, RationaleImage } from "@/domain/designDecision"
import { ImageGallery } from "@/presentation/components/ZoomCanvas"
import { useProjectRationales, useTimelineStepMutations } from "@/presentation/hooks/useRationales"

import * as styles from "./TimelineRationaleView.css"
import { TimelineStepForm } from "./TimelineStepForm"
import type { TimelineLinking } from "./TimelineStepForm"

const MIN_HEIGHT = 120
const MAX_HEIGHT_RATIO = 0.9

type Props = {
    projectId: string
    /** 研究者がステップを追加・編集・削除できるか（被験者実験の回答中は false） */
    editable?: boolean
    /** 編集でキャンバスの要素を選んで紐づけるためのもの（editable のときに渡す） */
    linking?: TimelineLinking
}

/** linking がないとき（要素は選べず、未紐づけでだけ保存できる） */
const NO_LINKING: TimelineLinking = {
    layerNodes: [],
    selectedLayerNodeId: null,
    onSelectLayerNode: () => {},
    propertyOptionsOf: () => [],
    transitionSourceIds: new Set(),
}

/** フォームの状態: 閉じている / 新規追加 / 既存ステップの編集 */
type FormState = { kind: "closed" } | { kind: "new" } | { kind: "edit"; rationale: Rationale; index: number }

/** payload.snapshots の画像（作業時の画面） */
function snapshotsOf(rationale: Rationale): RationaleImage[] {
    const snapshots = rationale.payload["snapshots"]
    if (!Array.isArray(snapshots)) return []
    return snapshots.filter(
        (s): s is RationaleImage => typeof s === "object" && s !== null && "dataUrl" in s && typeof s.dataUrl === "string",
    )
}

type StepCardProps = {
    index: number
    rationale: Rationale
    onEdit?: () => void
    onDelete?: () => void
}

function TimelineStepCard({ index, rationale, onEdit, onDelete }: StepCardProps) {
    const snapshots = snapshotsOf(rationale)
    const snapshot = snapshots[0] ?? null
    const hasAction = rationale.operationContent && rationale.operationContent.trim() !== ""

    return (
        <article className={styles.card} data-log-id={`timeline-card:${rationale.id}`} data-log-step={index + 1}>
            {/* ステップ番号 */}
            <div className={styles.cardHeader}>
                <p className={styles.stepIndex}>Step {index + 1}</p>
                {(onEdit || onDelete) && (
                    <div className={styles.cardTools}>
                        {onEdit && (
                            <button type="button" className={styles.cardToolButton} onClick={onEdit}>
                                編集
                            </button>
                        )}
                        {onDelete && (
                            <button type="button" className={styles.cardToolButton} onClick={onDelete}>
                                削除
                            </button>
                        )}
                    </div>
                )}
            </div>

            {/* ① 作業時の画像（snapshot があるときだけ表示） */}
            {snapshot && (
                <div className={styles.cardImageWrapper} data-log-region="timeline-card-image">
                    {/* 小さなキャンバスで見る（移動・拡大縮小、⤢ で拡大表示。複数枚は ‹ › で切り替え） */}
                    <ImageGallery images={snapshots} label={`Step ${index + 1} の作業画面`} canvasHeight={180} thumbnails={false} />
                </div>
            )}

            {/* ② 操作内容 */}
            <div className={styles.cardAction}>
                <p className={styles.cardSectionLabel}>操作内容</p>
                {hasAction ? (
                    <span>{rationale.operationContent}</span>
                ) : (
                    <span className={styles.cardActionEmpty}>（記録なし）</span>
                )}
            </div>

            {/* ③ コメント */}
            <div
                className={`${styles.cardRationale} ${snapshot ? "" : styles.cardRationaleFill}`}
                data-log-region="timeline-card-comment"
            >
                <p className={styles.cardSectionLabel}>コメント</p>
                <p className={styles.rationaleContent}>{rationale.content || "（内容なし）"}</p>
            </div>
        </article>
    )
}

/** 時系列ベースの設計根拠ビュー。全設計根拠を作成日時順に横並びで表示する */
export function TimelineRationaleView({ projectId, editable = false, linking = NO_LINKING }: Props) {
    const { data: rationales, isLoading } = useProjectRationales(projectId)
    const steps = useTimelineStepMutations(projectId)
    const [form, setForm] = useState<FormState>({ kind: "closed" })
    const trackRef = useRef<HTMLDivElement>(null)
    const spacerRef = useRef<HTMLDivElement>(null)
    const prevCount = useRef<number | null>(null)

    // 末尾の余白の幅: いちばん右までスクロールしたとき、最後のステップの左端がトラックの左端（padding の内側）に来る幅。
    // 表示の大きさに合わせて DOM を直接書き換える（再描画はしない）
    useLayoutEffect(() => {
        const track = trackRef.current
        const spacer = spacerRef.current
        if (!track || !spacer) return
        const fit = () => {
            const steps = track.querySelectorAll<HTMLElement>("[data-log-step]")
            const last = steps[steps.length - 1]
            if (!last) {
                spacer.style.width = "0px"
                return
            }
            const style = getComputedStyle(track)
            const padLeft = parseFloat(style.paddingLeft) || 0
            const padRight = parseFloat(style.paddingRight) || 0
            const gap = parseFloat(style.columnGap) || 0
            const trackLeft = track.getBoundingClientRect().left
            // スクロール量に左右されない、トラックの中身の座標で測る
            const lastLeft = last.getBoundingClientRect().left - trackLeft + track.scrollLeft
            const before = spacer.previousElementSibling as HTMLElement | null
            const itemsEnd = before ? before.getBoundingClientRect().right - trackLeft + track.scrollLeft : lastLeft
            // 最大スクロール量 = 中身の右端 − 表示幅。これが「最後のステップの左端 − 左 padding」になるようにする
            const width = lastLeft - padLeft + track.clientWidth - itemsEnd - gap - padRight
            spacer.style.width = `${Math.max(0, Math.round(width))}px`
        }
        fit()
        const observer = new ResizeObserver(fit)
        observer.observe(track)
        return () => observer.disconnect()
    })

    // ステップが増えたら右端（いま追加したステップ）までスクロールする
    useEffect(() => {
        const count = rationales?.length ?? 0
        if (prevCount.current !== null && count > prevCount.current && trackRef.current) {
            trackRef.current.scrollTo({ left: trackRef.current.scrollWidth, behavior: "smooth" })
        }
        prevCount.current = count
    }, [rationales?.length])

    async function handleDelete(rationale: Rationale, index: number) {
        if (!window.confirm(`Step ${index + 1} を削除しますか？（元に戻せません）`)) return
        try {
            await steps.remove.mutateAsync(rationale.id)
        } catch (err) {
            window.alert(`削除に失敗しました: ${(err as Error).message}`)
        }
    }

    // パネル高さ（初期値 = 50vh）
    const [panelHeight, setPanelHeight] = useState(() => window.innerHeight * 0.5)
    const isDragging = useRef(false)
    const dragStartY = useRef(0)
    const dragStartHeight = useRef(0)

    const handleDragStart = useCallback((e: React.MouseEvent) => {
        e.preventDefault()
        isDragging.current = true
        dragStartY.current = e.clientY
        dragStartHeight.current = panelHeight
    }, [panelHeight])

    useEffect(() => {
        const onMouseMove = (e: MouseEvent) => {
            if (!isDragging.current) return
            // 上に引くと高さが増える（clientY が小さくなる = delta が正）
            const delta = dragStartY.current - e.clientY
            const next = Math.max(MIN_HEIGHT, Math.min(window.innerHeight * MAX_HEIGHT_RATIO, dragStartHeight.current + delta))
            setPanelHeight(next)
        }
        const onMouseUp = () => { isDragging.current = false }
        document.addEventListener("mousemove", onMouseMove)
        document.addEventListener("mouseup", onMouseUp)
        return () => {
            document.removeEventListener("mousemove", onMouseMove)
            document.removeEventListener("mouseup", onMouseUp)
        }
    }, [])

    if (isLoading) {
        return <div className={styles.notice}>読み込み中…</div>
    }

    const list = rationales ?? []
    if (list.length === 0 && !editable) {
        return <div className={styles.notice}>設計根拠がありません</div>
    }

    const stepForm = form.kind !== "closed" && (
        <TimelineStepForm
            key={form.kind === "edit" ? form.rationale.id : "new"}
            initial={form.kind === "edit" ? form.rationale : null}
            stepNumber={form.kind === "edit" ? form.index + 1 : list.length + 1}
            saving={steps.create.isPending || steps.update.isPending}
            onSave={async (step) => {
                if (form.kind === "edit") await steps.update.mutateAsync({ id: form.rationale.id, ...step })
                else await steps.create.mutateAsync(step)
            }}
            onClose={() => setForm({ kind: "closed" })}
            linking={linking}
        />
    )

    return (
        <div className={styles.panel} style={{ height: panelHeight }} data-log-region="timeline-panel">
            {/* ドラッグハンドル: 上方向にドラッグでパネルを拡大 */}
            <div className={styles.dragHandle} onMouseDown={handleDragStart} />
            {/* 操作ログ: 時系列の横スクロールはこの領域で数える */}
            <div ref={trackRef} className={styles.track} data-log-region="timeline-track">
                {list.map((r, i) => (
                    <TimelineStepCard
                        key={r.id}
                        index={i}
                        rationale={r}
                        onEdit={editable ? () => setForm({ kind: "edit", rationale: r, index: i }) : undefined}
                        onDelete={editable ? () => void handleDelete(r, i) : undefined}
                    />
                ))}
                {/* 研究者用: 末尾に次のステップを追加 */}
                {editable && (
                    <button type="button" className={styles.addCard} onClick={() => setForm({ kind: "new" })}>
                        <span className={styles.addCardPlus}>＋</span>
                        <span>Step {list.length + 1} を追加</span>
                    </button>
                )}
                {/* 最後のステップを左端までスクロールできるようにする余白（右に課題のサイドバーが重なっても読めるように） */}
                <div ref={spacerRef} className={styles.trackSpacer} aria-hidden data-track-spacer />
            </div>
            {stepForm}
        </div>
    )
}
