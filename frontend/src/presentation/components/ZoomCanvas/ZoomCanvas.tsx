import { useEffect, useMemo, useRef, useState } from "react"
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react"
import { createPortal } from "react-dom"

import * as styles from "./ZoomCanvas.css"

export type Rect = { x: number; y: number; width: number; height: number }

type Props = {
    /** 映す画像の URL（SVG・PNG・JPEG・data URL）。null なら枠だけ */
    src: string | null
    /** 画像の大きさ（viewBox の座標） */
    width: number
    height: number
    /** 最初に映す範囲。破線の枠も描く（状態のコンポーネントなど）。なければ画像全体 */
    focus?: Rect | null
    /** 見出し（拡大表示のタイトル・読み上げ用） */
    label: string
    /** 小さなキャンバスの高さ（px） */
    canvasHeight?: number
    /** キャンバスの下に出すもの（画像の切り替えなど） */
    footer?: ReactNode
    /** 拡大表示の下に出すもの */
    modalFooter?: ReactNode
    /** 拡大表示の中の ← → キー（画像の切り替え） */
    onPrev?: () => void
    onNext?: () => void
    /** 拡大ボタンの data-log-id（実験の操作ログ用） */
    expandLogId?: string
    /** 拡大表示（ポップアップ）の中で使うとき */
    large?: boolean
}

const MIN_SCALE = 0.05
const MAX_SCALE = 40

/** 最初に映す範囲（focus の周りに少し余白を付ける。なければ全体） */
function initialView(width: number, height: number, focus: Rect | null | undefined): Rect {
    if (!focus) return { x: 0, y: 0, width: Math.max(1, width), height: Math.max(1, height) }
    const pad = Math.max(focus.width, focus.height) * 0.12 + 8
    return { x: focus.x - pad, y: focus.y - pad, width: focus.width + pad * 2, height: focus.height + pad * 2 }
}

/**
 * 小さなキャンバス。画像を、移動・拡大縮小しながら見られる。
 * - ドラッグ → 移動、ホイール → 移動、Ctrl（⌘）+ ホイール → 拡大縮小（メインのキャンバスと同じ）
 * - ＋ / − / ⟲ ボタンでも拡大縮小・元に戻せる
 * - 右上の ⤢ で拡大表示（ポップアップ）
 * ホイールは親（メインのキャンバス・横に並んだカード）には渡さない。
 */
export function ZoomCanvas(props: Props) {
    const { src, width, height, focus, label, canvasHeight = 200, footer, expandLogId, large = false } = props
    // 映すものが変わったら（別の画像に切り替えた・位置を計り直した）、最初の範囲に戻す
    const contentKey = `${src ?? ""}|${width}|${height}|${focus ? `${focus.x},${focus.y},${focus.width},${focus.height}` : ""}`
    const start = useMemo(
        () => initialView(width, height, focus),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [contentKey],
    )
    const [view, setView] = useState<Rect>(start)
    const [viewFor, setViewFor] = useState(start)
    if (viewFor !== start) {
        setViewFor(start)
        setView(start)
    }
    const [expanded, setExpanded] = useState(false)
    const svgRef = useRef<SVGSVGElement>(null)
    const drag = useRef<{ x: number; y: number } | null>(null)

    /** 画面 1px あたりの画像の長さ（preserveAspectRatio = meet のとき） */
    function unitsPerPixel(v: Rect): { s: number; rect: DOMRect } | null {
        const rect = svgRef.current?.getBoundingClientRect()
        if (!rect || rect.width === 0 || rect.height === 0) return null
        return { s: Math.max(v.width / rect.width, v.height / rect.height), rect }
    }

    /** 画面の点（client 座標）を中心に factor 倍する。点がなければ中心 */
    function zoomAt(factor: number, clientX?: number, clientY?: number) {
        setView((v) => {
            const maxWidth = start.width / MIN_SCALE
            const minWidth = start.width / MAX_SCALE
            const nextWidth = Math.min(maxWidth, Math.max(minWidth, v.width / factor))
            const f = v.width / nextWidth
            const m = unitsPerPixel(v)
            const cx = v.x + v.width / 2
            const cy = v.y + v.height / 2
            let ncx = cx
            let ncy = cy
            if (m && clientX !== undefined && clientY !== undefined) {
                const px = clientX - m.rect.left - m.rect.width / 2
                const py = clientY - m.rect.top - m.rect.height / 2
                // ポインタの下の点が動かないように中心をずらす
                ncx = cx + px * m.s - (px * m.s) / f
                ncy = cy + py * m.s - (py * m.s) / f
            }
            const w = v.width / f
            const h = v.height / f
            return { x: ncx - w / 2, y: ncy - h / 2, width: w, height: h }
        })
    }

    function panBy(dxPx: number, dyPx: number) {
        setView((v) => {
            const m = unitsPerPixel(v)
            if (!m) return v
            return { ...v, x: v.x - dxPx * m.s, y: v.y - dyPx * m.s }
        })
    }

    // ホイールは親に渡さない（passive: false で止める）
    const latest = useRef({ zoomAt, panBy })
    useEffect(() => {
        latest.current = { zoomAt, panBy }
    })
    useEffect(() => {
        const svg = svgRef.current
        if (!svg) return
        function onWheel(e: WheelEvent) {
            e.preventDefault()
            e.stopPropagation()
            if (e.ctrlKey || e.metaKey) latest.current.zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY)
            else latest.current.panBy(-e.deltaX, -e.deltaY)
        }
        svg.addEventListener("wheel", onWheel, { passive: false })
        return () => svg.removeEventListener("wheel", onWheel)
    }, [])

    function onPointerDown(e: ReactPointerEvent<SVGSVGElement>) {
        if (e.button !== 0) return
        e.stopPropagation()
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { x: e.clientX, y: e.clientY }
    }
    function onPointerMove(e: ReactPointerEvent<SVGSVGElement>) {
        const d = drag.current
        if (!d) return
        panBy(e.clientX - d.x, e.clientY - d.y)
        drag.current = { x: e.clientX, y: e.clientY }
    }
    function onPointerUp() {
        drag.current = null
    }

    return (
        <div className={large ? styles.wrapLarge : styles.wrap}>
            <div className={`${styles.frame} ${large ? styles.frameLarge : ""}`} style={large ? undefined : { height: canvasHeight }} data-zoom-canvas>
                <svg
                    ref={svgRef}
                    className={styles.svg}
                    viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`}
                    preserveAspectRatio="xMidYMid meet"
                    role="img"
                    aria-label={label}
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerCancel={onPointerUp}
                >
                    {src ? (
                        <image href={src} x={0} y={0} width={width} height={height} />
                    ) : (
                        <rect x={0} y={0} width={width} height={height} className={styles.placeholder} />
                    )}
                    {focus && (
                        <rect
                            className={styles.focus}
                            x={focus.x}
                            y={focus.y}
                            width={focus.width}
                            height={focus.height}
                            vectorEffect="non-scaling-stroke"
                        />
                    )}
                </svg>

                <div className={styles.tools}>
                    <button type="button" className={styles.tool} onClick={() => zoomAt(1.25)} aria-label="拡大" title="拡大">＋</button>
                    <button type="button" className={styles.tool} onClick={() => zoomAt(0.8)} aria-label="縮小" title="縮小">−</button>
                    <button type="button" className={styles.tool} onClick={() => setView(start)} aria-label="元の大きさに戻す" title="元の大きさに戻す">⟲</button>
                </div>

                {!large && (
                    <button
                        type="button"
                        className={styles.expand}
                        onClick={() => setExpanded(true)}
                        aria-label={`${label}を拡大表示`}
                        title="拡大表示"
                        data-log-id={expandLogId}
                    >
                        ⤢
                    </button>
                )}
            </div>
            {footer}

            {expanded && <ZoomCanvasModal {...props} onClose={() => setExpanded(false)} />}
        </div>
    )
}

/** 拡大表示（ポップアップ）。キャンバスの外（body 直下）に出す */
function ZoomCanvasModal({ onClose, ...props }: Props & { onClose: () => void }) {
    const { label, modalFooter, onPrev, onNext } = props
    const keys = useRef({ onClose, onPrev, onNext })
    useEffect(() => {
        keys.current = { onClose, onPrev, onNext }
    })
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") keys.current.onClose()
            else if (e.key === "ArrowLeft") keys.current.onPrev?.()
            else if (e.key === "ArrowRight") keys.current.onNext?.()
        }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [])

    return createPortal(
        <div className={styles.overlay} onClick={onClose} data-log-region="rationale-container">
            <div
                className={styles.dialog}
                role="dialog"
                aria-modal="true"
                aria-label={label}
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
            >
                <div className={styles.dialogHeader}>
                    <h2 className={styles.dialogTitle}>{label}</h2>
                    <span className={styles.dialogHint}>ドラッグで移動 / Ctrl + ホイールで拡大縮小</span>
                    <button type="button" className={styles.close} onClick={onClose} aria-label="閉じる">×</button>
                </div>
                <ZoomCanvas {...props} footer={modalFooter} large />
            </div>
        </div>,
        document.body,
    )
}
