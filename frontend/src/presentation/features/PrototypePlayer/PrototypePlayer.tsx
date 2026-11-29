import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { Link } from "react-router"

import type { GuiElement } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"
import type { Overlay } from "@/domain/overlay"
import { APPEARANCE_LABEL, dismissTimeoutMs, hasDismiss, overlaysForScreen, previewPlacement } from "@/domain/overlay"
import type { HistoryEntry, PrototypeState, TransitionAnimation } from "@/domain/prototype"
import { defaultPageSettings, getPageSettings, popHistory, pushHistory, resolveViewportSize, startHistory } from "@/domain/prototype"
import type { LocalBboxMap } from "@/presentation/hooks/useLayerBBoxes"
import { PageView } from "./PageView"
import type { PageAction, PageViewHandle } from "./PageView"
import * as styles from "./PrototypePlayer.css"

type Props = {
    elements: readonly GuiElement[]
    layerNodes: readonly LayerNode[]
    bboxes: LocalBboxMap
    prototype: PrototypeState
    startArtifactId: string
    /** 「エディタに戻る」のリンク先 */
    editorHref: string
}

/** ページの周りに空ける余白（px） */
const STAGE_PADDING = 32
/** ホットスポット以外をクリックしたとき、ホットスポットを光らせる時間 */
const FLASH_MS = 500

/** 切り替えアニメーション中、下に残しておく直前のページ */
type Outgoing = { entry: HistoryEntry; key: number }

/** 重ねているオーバレイ（同じオーバレイを出し直したら key が変わり、アニメーションと時間経過をやり直す） */
type OpenOverlay = { overlay: Overlay; key: number }

let overlaySeq = 0

/**
 * プロトタイプのプレビュー（Figma の「プレゼンテーション」相当）。
 * - ホットスポットをクリックすると設定どおりにページを切り替え、履歴をたどって戻れる
 * - オーバレイは今のページを残したまま上に重ね、設定した条件（時間経過・背景・×）で閉じる
 * - システムイベントのオーバレイは、上部のバーのメニューから発生させる
 */
export function PrototypePlayer({ elements, layerNodes, bboxes, prototype, startArtifactId, editorHref }: Props) {
    const [history, setHistory] = useState<HistoryEntry[]>(() => startHistory(startArtifactId))
    const [animation, setAnimation] = useState<TransitionAnimation>("instant")
    // ページを切り替えるたびに増やし、表示中ページを作り直す（スクロール位置・アニメーションのリセット）
    const [viewKey, setViewKey] = useState(0)
    const [outgoing, setOutgoing] = useState<Outgoing | null>(null)
    const [openOverlays, setOpenOverlays] = useState<OpenOverlay[]>([])
    const [systemMenuOpen, setSystemMenuOpen] = useState(false)
    const [alwaysShowHotspots, setAlwaysShowHotspots] = useState(false)
    const [flash, setFlash] = useState(false)
    const [stageSize, setStageSize] = useState({ width: 0, height: 0 })

    const stageRef = useRef<HTMLDivElement>(null)
    const pageRef = useRef<PageViewHandle>(null)

    const current = history[history.length - 1]
    const element = elements.find((e) => e.id === current.artifactId)

    // ---- 画面の大きさに合わせて縮小する ----
    useLayoutEffect(() => {
        const stage = stageRef.current
        if (!stage) return
        const observer = new ResizeObserver(([entry]) => {
            setStageSize({ width: entry.contentRect.width, height: entry.contentRect.height })
        })
        observer.observe(stage)
        return () => observer.disconnect()
    }, [])

    useEffect(() => {
        if (!flash) return
        const id = setTimeout(() => setFlash(false), FLASH_MS)
        return () => clearTimeout(id)
    }, [flash])

    // ---- ページ切り替え ----

    function show(nextHistory: HistoryEntry[], nextAnimation: TransitionAnimation) {
        const leaving = { ...current, scroll: pageRef.current?.getScroll() ?? current.scroll }
        setOutgoing(nextAnimation === "instant" ? null : { entry: leaving, key: viewKey })
        setHistory(nextHistory)
        setAnimation(nextAnimation)
        setViewKey((k) => k + 1)
        // 別のページへ移ったら、重ねていたオーバレイは閉じる
        setOpenOverlays([])
    }

    function goBack(backAnimation: TransitionAnimation) {
        const popped = popHistory(history, backAnimation)
        if (popped) show(popped.history, popped.animation)
    }

    function restart() {
        setOutgoing(null)
        setHistory(startHistory(startArtifactId))
        setAnimation("instant")
        setViewKey((k) => k + 1)
        setOpenOverlays([])
    }

    // ---- オーバレイ ----

    function openOverlay(overlay: Overlay) {
        if (!elements.some((e) => e.id === overlay.overlayArtifactId)) return
        setSystemMenuOpen(false)
        // 同じオーバレイが開いていたら出し直す
        setOpenOverlays((list) => [...list.filter((o) => o.overlay.id !== overlay.id), { overlay, key: ++overlaySeq }])
    }

    function closeOverlay(key: number) {
        setOpenOverlays((list) => list.filter((o) => o.key !== key))
    }

    function handleAction(action: PageAction, overlayKey?: number) {
        switch (action.kind) {
            case "overlay":
                openOverlay(action.overlay)
                return
            case "close":
                if (overlayKey !== undefined) closeOverlay(overlayKey)
                return
            case "screen": {
                const t = action.transition
                if (t.action === "navigate") {
                    const dest = t.destinationArtifactId
                    if (!dest || !elements.some((e) => e.id === dest)) return
                    const scroll = pageRef.current?.getScroll() ?? { x: 0, y: 0 }
                    show(pushHistory(history, dest, t.animation, scroll), t.animation)
                } else if (t.action === "back") {
                    goBack(t.animation)
                } else if (t.destinationLayerNodeId) {
                    pageRef.current?.scrollToNode(t.destinationLayerNodeId)
                }
                return
            }
        }
    }

    /** そのページ（または重ねる UI）のレイヤーに付いている動作 */
    function actionsFor(artifactId: string): PageAction[] {
        const nodeIds = new Set(layerNodes.filter((n) => n.svgId === artifactId).map((n) => n.id))
        const actions: PageAction[] = prototype.screenTransitions
            .filter((t) => nodeIds.has(t.sourceLayerNodeId))
            .map((t) => ({ kind: "screen", sourceLayerNodeId: t.sourceLayerNodeId, transition: t }))
        for (const overlay of prototype.overlays) {
            // システムイベントは操作では出さない（バーのメニューから出す）
            if (overlay.trigger.type !== "user_action" || !overlay.sourceLayerNodeId || !nodeIds.has(overlay.sourceLayerNodeId)) continue
            actions.push({ kind: "overlay", sourceLayerNodeId: overlay.sourceLayerNodeId, overlay })
        }
        return actions
    }

    // ---- キーボード操作: ← / Backspace で戻る、R で最初から ----
    const latest = useRef({ goBack, restart })
    useEffect(() => { latest.current = { goBack, restart } })
    useEffect(() => {
        function handleKeyDown(e: KeyboardEvent) {
            if (e.key === "ArrowLeft" || e.key === "Backspace") {
                e.preventDefault()
                latest.current.goBack("instant")
            } else if (e.key === "r" || e.key === "R") {
                latest.current.restart()
            }
        }
        window.addEventListener("keydown", handleKeyDown)
        return () => window.removeEventListener("keydown", handleKeyDown)
    }, [])

    if (!element) {
        return (
            <div className={styles.root}>
                <p className={styles.message}>ページが見つかりません。<br /><Link to={editorHref}>エディタに戻る</Link></p>
            </div>
        )
    }

    const settings = getPageSettings(prototype, element.id)
    const viewport = resolveViewportSize(settings, element)
    const scale = stageSize.width > 0
        ? Math.min(1, (stageSize.width - STAGE_PADDING * 2) / viewport.width, (stageSize.height - STAGE_PADDING * 2) / viewport.height)
        : 1

    const systemEvents = overlaysForScreen(prototype.overlays, element.id).filter((o) => o.trigger.type === "system_event")

    function renderPage(entry: HistoryEntry, interactive: boolean) {
        const el = elements.find((e) => e.id === entry.artifactId)
        if (!el) return null
        return (
            <PageView
                ref={interactive ? pageRef : undefined}
                element={el}
                nodes={layerNodes.filter((n) => n.svgId === el.id)}
                bboxes={bboxes}
                settings={getPageSettings(prototype, el.id)}
                actions={actionsFor(el.id)}
                highlightHotspots={interactive && (alwaysShowHotspots || flash)}
                initialScroll={entry.scroll}
                scale={scale}
                interactive={interactive}
                onHotspot={(action) => handleAction(action)}
                onMiss={() => setFlash(true)}
            />
        )
    }

    const hasHotspots = prototype.screenTransitions.length > 0 || prototype.overlays.length > 0

    return (
        <div className={styles.root}>
            <header className={styles.topBar}>
                <div className={styles.topLeft}>
                    <Link className={styles.barButton} to={editorHref}>← エディタに戻る</Link>
                </div>
                <div className={styles.pageTitle}>
                    {element.name}
                    <span className={styles.pageMeta}>
                        {Math.round(viewport.width)}×{Math.round(viewport.height)} · {Math.round(scale * 100)}%
                    </span>
                </div>
                <div className={styles.topRight}>
                    <div className={styles.menuAnchor}>
                        <button
                            className={styles.barButton}
                            disabled={systemEvents.length === 0}
                            onClick={() => setSystemMenuOpen((v) => !v)}
                            aria-expanded={systemMenuOpen}
                            title={systemEvents.length === 0 ? "この画面にはシステムイベントのオーバレイがありません" : "システムイベントを発生させる"}
                        >
                            システムイベント ▾
                        </button>
                        {systemMenuOpen && systemEvents.length > 0 && (
                            <div className={styles.menu} role="menu">
                                {systemEvents.map((o) => (
                                    <button key={o.id} role="menuitem" className={styles.menuItem} onClick={() => openOverlay(o)}>
                                        {o.trigger.detail || o.name || "システムイベント"}
                                        <span className={styles.menuHint}>{o.name} を{APPEARANCE_LABEL[o.appearance]}で表示</span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                    <button className={styles.barButton} disabled={history.length <= 1} onClick={() => goBack("instant")}>
                        ← 戻る
                    </button>
                    <button className={styles.barButton} onClick={restart}>↺ 最初から</button>
                    <button
                        className={`${styles.barButton} ${alwaysShowHotspots ? styles.barButtonActive : ""}`}
                        onClick={() => setAlwaysShowHotspots((v) => !v)}
                    >
                        ホットスポット表示
                    </button>
                </div>
            </header>

            <div ref={stageRef} className={styles.stage}>
                <div className={styles.device} style={{ width: viewport.width * scale, height: viewport.height * scale }}>
                    <div
                        className={styles.deviceInner}
                        style={{ width: viewport.width, height: viewport.height, transform: `scale(${scale})` }}
                    >
                        {outgoing && (
                            <div key={`out-${outgoing.key}`} className={styles.layer}>
                                {renderPage(outgoing.entry, false)}
                            </div>
                        )}
                        <div
                            key={`view-${viewKey}`}
                            className={`${styles.layer} ${styles.enter[animation]}`}
                            onAnimationEnd={() => setOutgoing(null)}
                        >
                            {renderPage(current, true)}
                        </div>

                        {/* オーバレイ：元の画面は後ろに残したまま重ねる */}
                        {openOverlays.map(({ overlay, key }) => {
                            const ui = elements.find((e) => e.id === overlay.overlayArtifactId)
                            if (!ui) return null
                            return (
                                <OverlayLayer
                                    key={key}
                                    overlay={overlay}
                                    ui={ui}
                                    viewport={viewport}
                                    scale={scale}
                                    nodes={layerNodes.filter((n) => n.svgId === ui.id)}
                                    bboxes={bboxes}
                                    actions={actionsFor(ui.id)}
                                    highlightHotspots={alwaysShowHotspots || flash}
                                    onAction={(action) => handleAction(action, key)}
                                    onClose={() => closeOverlay(key)}
                                    onMiss={() => setFlash(true)}
                                />
                            )
                        })}
                    </div>
                </div>
            </div>

            <p className={styles.bottomHint}>
                {hasHotspots
                    ? "クリックで操作 · ホットスポット以外をクリックすると操作できる場所が光ります · ← で戻る · R で最初から"
                    : "画面遷移・オーバレイがまだありません。エディタのプロトタイプモードでレイヤーに設定してください。"}
            </p>
        </div>
    )
}

type OverlayLayerProps = {
    overlay: Overlay
    /** 重ねる UI の成果物 */
    ui: GuiElement
    viewport: { width: number; height: number }
    scale: number
    nodes: readonly LayerNode[]
    bboxes: LocalBboxMap
    actions: PageAction[]
    highlightHotspots: boolean
    onAction: (action: PageAction) => void
    onClose: () => void
    onMiss: () => void
}

/**
 * 重ねているオーバレイ 1 つ。
 * - 出現：フェードイン・ポップアップは中央、スライドインは下から
 * - 消失：時間経過（タイマー）・背景を押す（透明な背景）・×（指定レイヤー、なければ右上に自動の ×）
 * 背景を押して閉じないオーバレイ（トーストなど）は背景を置かず、後ろの画面を操作できる。
 */
function OverlayLayer({ overlay, ui, viewport, scale, nodes, bboxes, actions, highlightHotspots, onAction, onClose, onMiss }: OverlayLayerProps) {
    const timeoutMs = dismissTimeoutMs(overlay)
    const latestClose = useRef(onClose)
    useEffect(() => { latestClose.current = onClose })
    useEffect(() => {
        if (timeoutMs === null) return
        const id = setTimeout(() => latestClose.current(), timeoutMs)
        return () => clearTimeout(id)
    }, [timeoutMs])

    const closeByButton = hasDismiss(overlay, "close_button")
    const closeLayer = closeByButton && overlay.closeLayerNodeId && nodes.some((n) => n.id === overlay.closeLayerNodeId)
        ? overlay.closeLayerNodeId
        : null
    const allActions: PageAction[] = closeLayer
        ? [...actions.filter((a) => a.sourceLayerNodeId !== closeLayer), { kind: "close", sourceLayerNodeId: closeLayer }]
        : actions
    // 設定した表示場所（中央・左上 … ・手動）に出す
    const pos = previewPlacement(overlay.position, viewport, ui)

    return (
        <div className={styles.overlayRoot} data-overlay={overlay.id}>
            {hasDismiss(overlay, "outside_click") && (
                <div className={styles.overlayBackdrop} onClick={onClose} data-overlay-backdrop title="押すと閉じる" />
            )}
            <div
                className={`${styles.overlayBox} ${styles.overlayEnter[overlay.appearance]}`}
                style={{ left: pos.left, top: pos.top, width: ui.width, height: ui.height }}
            >
                <PageView
                    element={ui}
                    nodes={nodes}
                    bboxes={bboxes}
                    settings={{ ...defaultPageSettings(ui.id), scrollDirection: "none" }}
                    actions={allActions}
                    highlightHotspots={highlightHotspots}
                    initialScroll={{ x: 0, y: 0 }}
                    scale={scale}
                    interactive
                    onHotspot={onAction}
                    onMiss={onMiss}
                />
                {closeByButton && !closeLayer && (
                    <button className={styles.overlayClose} onClick={onClose} aria-label="オーバレイを閉じる" title="閉じる">
                        ×
                    </button>
                )}
            </div>
        </div>
    )
}
