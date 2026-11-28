import { useImperativeHandle, useLayoutEffect, useMemo, useRef } from "react"
import type { PointerEvent as ReactPointerEvent, Ref, WheelEvent as ReactWheelEvent } from "react"

import type { GuiElement } from "@/domain/guiElement"
import { clipRectOf, hideSvgLayers, isolateSvgLayer, layerContentSvg } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"
import type { Overlay } from "@/domain/overlay"
import type { LayerScrollDirection, PageSettings, ScreenTransition, StickyLayer } from "@/domain/prototype"
import {
    dragAxis,
    findFixedAncestor,
    findInnermostAncestor,
    fixedLayerPosition,
    outermostFixedNodeIds,
    resolveViewportSize,
    scrollOverflow,
    scrollViewportRect,
    stickyLayerPosition,
} from "@/domain/prototype"
import type { LocalBbox, LocalBboxMap } from "@/presentation/hooks/useLayerBBoxes"
import * as styles from "./PrototypePlayer.css"

/**
 * ホットスポットを押したときの動作
 * - screen  … 画面遷移（ページ移動・戻る・スクロール）
 * - overlay … オーバレイを重ねる
 * - close   … 重ねているオーバレイを閉じる（オーバレイの中の「×」にしたレイヤー）
 */
export type PageAction =
    | { kind: "screen"; sourceLayerNodeId: string; transition: ScreenTransition }
    | { kind: "overlay"; sourceLayerNodeId: string; overlay: Overlay }
    | { kind: "close"; sourceLayerNodeId: string }

/** 親（プレイヤー）から呼べる操作 */
export type PageViewHandle = {
    getScroll: () => { x: number; y: number }
    scrollToNode: (layerNodeId: string) => void
}

type Props = {
    ref?: Ref<PageViewHandle>
    element: GuiElement
    /** このページに属するレイヤー */
    nodes: readonly LayerNode[]
    bboxes: LocalBboxMap
    settings: PageSettings
    /** このページのレイヤーに付いている動作 */
    actions: readonly PageAction[]
    /** ホットスポットを青く表示するか */
    highlightHotspots: boolean
    /** 表示したときのスクロール位置（戻ってきたときに復元する） */
    initialScroll: { x: number; y: number }
    /** 表示倍率（ドラッグ量を画面上の px からページの px に直すため） */
    scale: number
    /** false のときは操作を受け付けない（切り替えアニメーション中の下のページ） */
    interactive: boolean
    onHotspot: (action: PageAction) => void
    /** ホットスポット以外をクリックしたとき */
    onMiss: () => void
}

const DRAG_THRESHOLD = 4

type Hotspot = { action: PageAction; bbox: LocalBbox }

const toDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

const KEY_SEPARATOR = "|"

/** 固定レイヤー（入れ子は外側だけ）の id 属性をつないだ文字列（画像を作り直すかの判定に使う） */
function fixedLayersKey(fixedLayerNodeIds: readonly string[], nodes: readonly LayerNode[]): string {
    return outermostFixedNodeIds(fixedLayerNodeIds, nodes)
        .map((id) => nodes.find((n) => n.id === id)?.figmaId)
        .filter((id): id is string => id !== undefined)
        .join(KEY_SEPARATOR)
}

type ScrollLayerView = {
    layerNodeId: string
    figmaId: string
    direction: LayerScrollDirection
    bbox: LocalBbox
    /** 中にある固定レイヤーの id 属性（中身の画像からは消し、コンポーネントに対して動かないように別に重ねる） */
    fixedInside: string[]
}

/**
 * それだけでスクロールするコンポーネント。固定レイヤーの中のものは扱わず、入れ子は外側だけにする。
 */
function scrollLayerViews(settings: PageSettings, nodes: readonly LayerNode[], bboxes: LocalBboxMap): ScrollLayerView[] {
    const layers = (settings.scrollLayers ?? []).filter(
        (l) => findFixedAncestor(l.layerNodeId, settings.fixedLayerNodeIds, nodes) === null,
    )
    const outermost = new Set(outermostFixedNodeIds(layers.map((l) => l.layerNodeId), nodes))
    const fixedIds = outermostFixedNodeIds(settings.fixedLayerNodeIds, nodes)
    const figmaIdOf = (id: string) => nodes.find((n) => n.id === id)?.figmaId
    const result: ScrollLayerView[] = []
    for (const l of layers) {
        const bbox = bboxes.get(l.layerNodeId)
        const figmaId = figmaIdOf(l.layerNodeId)
        if (!outermost.has(l.layerNodeId) || !bbox || !figmaId) continue
        const fixedInside = fixedIds
            .filter((id) => id !== l.layerNodeId && findInnermostAncestor(id, [l.layerNodeId], nodes) === l.layerNodeId)
            .map(figmaIdOf)
            .filter((id): id is string => id !== undefined)
        result.push({ ...l, figmaId, bbox, fixedInside })
    }
    return result
}

/**
 * 端に来たら止まるレイヤーのうち、ページのスクロールに対して扱えるもの。
 * 常に固定するレイヤー・それだけでスクロールするコンポーネントの中のものは扱わない。
 */
function pageStickyLayers(settings: PageSettings, nodes: readonly LayerNode[]): StickyLayer[] {
    const scrollIds = (settings.scrollLayers ?? []).map((l) => l.layerNodeId)
    return (settings.stickyLayers ?? []).filter(
        (l) =>
            findFixedAncestor(l.layerNodeId, settings.fixedLayerNodeIds, nodes) === null &&
            findInnermostAncestor(l.layerNodeId, scrollIds, nodes) === null,
    )
}

/** スクロールするコンポーネントの id 属性と中身の範囲（画像を作り直すかの判定に使う） */
function scrollLayersKey(settings: PageSettings, nodes: readonly LayerNode[], bboxes: LocalBboxMap): string {
    return JSON.stringify(
        scrollLayerViews(settings, nodes, bboxes).map((l) => ({ figmaId: l.figmaId, bbox: l.bbox, fixedInside: l.fixedInside })),
    )
}

type PageImages = {
    src: string
    fixedSrcs: Map<string, string>
    /** figmaId → 中身だけの画像と、クリップの枠 */
    scrollImages: Map<string, { src: string; clip: { x: number; y: number; width: number; height: number } | null }>
}

/**
 * スクロールする画像（固定レイヤー・スクロールするコンポーネントを消したもの）と、
 * 固定レイヤーごとの画像（そのレイヤーだけ）、スクロールするコンポーネントごとの画像（はみ出した部分も含む中身）
 */
function pageImageSources(svg: string | undefined, fixedKey: string, scrollKey: string): PageImages {
    if (!svg) return { src: "", fixedSrcs: new Map(), scrollImages: new Map() }
    const ids = fixedKey ? fixedKey.split(KEY_SEPARATOR) : []
    const scrolls = JSON.parse(scrollKey) as { figmaId: string; bbox: LocalBbox; fixedInside: string[] }[]
    return {
        src: toDataUrl(hideSvgLayers(svg, [...ids, ...scrolls.map((l) => l.figmaId)])),
        fixedSrcs: new Map(ids.map((id) => [id, toDataUrl(isolateSvgLayer(svg, id))])),
        scrollImages: new Map(
            scrolls.map((l) => [l.figmaId, { src: toDataUrl(layerContentSvg(svg, l.figmaId, l.bbox, l.fixedInside)), clip: clipRectOf(svg, l.figmaId) }]),
        ),
    }
}

type Drag = {
    x: number
    y: number
    left: number
    top: number
    moved: boolean
    /** スクロールするコンポーネントの上で始めたドラッグ */
    layer: { el: HTMLDivElement; direction: LayerScrollDirection; left: number; top: number } | null
    /** ドラッグの向き（決まるまで null） */
    axis: "x" | "y" | "page" | null
}

/**
 * プレビュー中の 1 ページ。
 * ページの SVG を画像として表示し、その上にクリックできる透明な領域（ホットスポット）を重ねる。
 * - 表示枠からはみ出す部分は設定された方向にスクロールできる（ホイール・ドラッグ）
 * - 固定レイヤーは、スクロールする画像からは消し、そのレイヤーだけを描いた画像を表示枠に対して動かないように重ねる
 */
export function PageView({
    ref, element, nodes, bboxes, settings, actions,
    highlightHotspots, initialScroll, scale, interactive, onHotspot, onMiss,
}: Props) {
    const scrollerRef = useRef<HTMLDivElement>(null)
    const dragRef = useRef<Drag | null>(null)
    // スクロールするコンポーネントの最初の位置を合わせたもの
    const initializedLayersRef = useRef(new Set<string>())
    // ドラッグでスクロールした直後の click は無視する
    const suppressClickRef = useRef(false)

    // 端に来たら止まるレイヤー → 表示している要素と、一度固定されたか
    const stickyElsRef = useRef(new Map<string, HTMLDivElement>())
    const stuckRef = useRef(new Set<string>())

    const page = { width: element.width, height: element.height }
    const viewport = resolveViewportSize(settings, page)
    const overflow = scrollOverflow(settings.scrollDirection)

    // 端に来たら止まるレイヤーは、画像の作り方とホットスポットの入れ先は固定レイヤーと同じに扱い、
    // 表示位置だけスクロールに合わせて決める
    const stickyLayers = pageStickyLayers(settings, nodes)
    const stickyById = new Map(stickyLayers.map((l) => [l.layerNodeId, l]))
    const pinnedIds = [...settings.fixedLayerNodeIds, ...stickyLayers.map((l) => l.layerNodeId)]

    // 固定レイヤー（入れ子は外側だけ）と、その表示位置
    const fixedLayers = outermostFixedNodeIds(pinnedIds, nodes)
        .map((id) => {
            const bbox = bboxes.get(id)
            const figmaId = nodes.find((n) => n.id === id)?.figmaId
            return bbox && figmaId ? { id, figmaId, bbox, pos: fixedLayerPosition(bbox, page, viewport) } : null
        })
        .filter((f): f is NonNullable<typeof f> => f !== null)

    // スクロールする画像（固定レイヤーを消したもの）と、固定レイヤーごとの画像（そのレイヤーだけ）。
    // 同じ画像を切り抜いて重ねると、スクロールしたときに元の場所の固定レイヤーも動いて二重に見えるため
    // 依存に使う文字列は、ほかで使わない一時的な配列から作る（React Compiler が変更されうる値と見なさないように）
    const fixedKey = fixedLayersKey(
        [...settings.fixedLayerNodeIds, ...pageStickyLayers(settings, nodes).map((l) => l.layerNodeId)],
        nodes,
    )
    const scrollKey = scrollLayersKey(settings, nodes, bboxes)
    const svgContent = element.svgContent
    const { src, fixedSrcs, scrollImages } = useMemo(
        () => pageImageSources(svgContent, fixedKey, scrollKey),
        [svgContent, fixedKey, scrollKey],
    )
    const scrollLayers = scrollLayerViews(settings, nodes, bboxes)
    const scrollLayerIds = scrollLayers.map((l) => l.layerNodeId)
    // スクロールするコンポーネントの中の固定レイヤーは、表示枠ではなくそのコンポーネントに対して固定する
    // （横スクロールでは動かず、ページの縦スクロールではページと一緒に動く）
    const insideScroll = (id: string) => findInnermostAncestor(id, scrollLayerIds, nodes) !== null
    const pageFixedLayers = fixedLayers.filter((f) => !insideScroll(f.id) && !stickyById.has(f.id))
    const componentFixedLayers = fixedLayers.filter((f) => insideScroll(f.id) && !stickyById.has(f.id))
    const stickyViews = fixedLayers.flatMap((f) => {
        const sticky = stickyById.get(f.id)
        return sticky ? [{ ...f, sticky }] : []
    })

    // ホットスポットを、固定レイヤーの中のものとスクロールする部分のものに分ける。
    // 小さいものほど上に重ねたいので面積の大きい順に並べる
    const hotspotsByFixed = new Map<string | null, Hotspot[]>()
    for (const action of actions) {
        const bbox = bboxes.get(action.sourceLayerNodeId)
        if (!bbox) continue
        // 固定レイヤーの中 → スクロールするコンポーネントの中 → ページ の順に入れ先を決める
        const fixedId =
            findFixedAncestor(action.sourceLayerNodeId, pinnedIds, nodes) ??
            findInnermostAncestor(action.sourceLayerNodeId, scrollLayerIds, nodes)
        const list = hotspotsByFixed.get(fixedId) ?? []
        list.push({ action, bbox })
        hotspotsByFixed.set(fixedId, list)
    }
    for (const list of hotspotsByFixed.values()) {
        list.sort((a, b) => b.bbox.width * b.bbox.height - a.bbox.width * a.bbox.height)
    }

    // 上端に固定されたレイヤーの下端。scroll_to でその下に目的のレイヤーが来るようにする
    const topInset = Math.max(
        0,
        ...pageFixedLayers.filter((f) => f.pos.top < viewport.height / 2).map((f) => f.pos.top + f.bbox.height),
    )

    // 下端に固定されたレイヤー（タブバーなど）の上端から表示枠の下端まで。下端で止めるレイヤーはその上で止める
    const bottomInset = Math.max(
        0,
        ...pageFixedLayers.filter((f) => f.pos.top >= viewport.height / 2).map((f) => viewport.height - f.pos.top),
    )

    /** 端に来たら止まるレイヤーを、今のスクロール位置に合わせて置き直す（再描画せずに直接動かす） */
    function placeStickyLayers() {
        const scroller = scrollerRef.current
        if (!scroller) return
        for (const { id, bbox, sticky } of stickyViews) {
            const el = stickyElsRef.current.get(id)
            if (!el) continue
            const { top, stuck } = stickyLayerPosition({
                naturalTop: bbox.y - scroller.scrollTop,
                height: bbox.height,
                viewportHeight: viewport.height,
                edge: sticky.edge,
                insets: { top: topInset, bottom: bottomInset },
                keepAfterStuck: sticky.keepAfterStuck,
                wasStuck: stuckRef.current.has(id),
            })
            if (stuck) stuckRef.current.add(id)
            else stuckRef.current.delete(id)
            el.style.top = `${top}px`
            el.style.left = `${bbox.x - scroller.scrollLeft}px`
            el.dataset.stuck = stuck ? "true" : "false"
        }
    }

    useLayoutEffect(() => {
        const scroller = scrollerRef.current
        if (!scroller) return
        scroller.scrollLeft = initialScroll.x
        scroller.scrollTop = initialScroll.y
        // 表示したときの位置だけ反映すればよい
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    // 設定や大きさが変わったときも置き直す（スクロール中は onScroll で置き直す）
    useLayoutEffect(placeStickyLayers)

    useImperativeHandle(ref, () => ({
        getScroll: () => ({ x: scrollerRef.current?.scrollLeft ?? 0, y: scrollerRef.current?.scrollTop ?? 0 }),
        scrollToNode: (layerNodeId: string) => {
            const bbox = bboxes.get(layerNodeId)
            if (!bbox || !scrollerRef.current) return
            scrollerRef.current.scrollTo({ left: bbox.x, top: bbox.y - topInset, behavior: "smooth" })
        },
    }), [bboxes, topInset])

    // ---- ドラッグでスクロール（モバイルのスワイプ操作の代わり） ----

    function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
        if (!interactive || event.button !== 0 || !scrollerRef.current) return
        const layerEl = (event.target as HTMLElement).closest<HTMLDivElement>("[data-scroll-layer]")
        const direction = layerEl?.dataset.scrollLayer as LayerScrollDirection | undefined
        dragRef.current = {
            x: event.clientX, y: event.clientY,
            left: scrollerRef.current.scrollLeft, top: scrollerRef.current.scrollTop,
            moved: false,
            layer: layerEl && direction ? { el: layerEl, direction, left: layerEl.scrollLeft, top: layerEl.scrollTop } : null,
            axis: null,
        }
    }

    function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
        const drag = dragRef.current
        const scroller = scrollerRef.current
        if (!drag || !scroller) return
        const dx = event.clientX - drag.x
        const dy = event.clientY - drag.y
        if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
        // スクロールするコンポーネントの上では、マウスを動かした向きでどちらを動かすか決める（決めたらドラッグの間は変えない）
        if (drag.layer && drag.axis === null) {
            drag.axis = dragAxis(dx, dy, drag.layer.direction)
            if (drag.axis === null) return
        }
        if (!drag.moved) event.currentTarget.setPointerCapture(event.pointerId)
        drag.moved = true
        if (drag.layer && drag.axis === "x") {
            drag.layer.el.scrollLeft = drag.layer.left - dx / scale
            return
        }
        if (drag.layer && drag.axis === "y") {
            drag.layer.el.scrollTop = drag.layer.top - dy / scale
            return
        }
        if (overflow.overflowX === "auto") scroller.scrollLeft = drag.left - dx / scale
        if (overflow.overflowY === "auto") scroller.scrollTop = drag.top - dy / scale
    }

    function handlePointerUp() {
        if (dragRef.current?.moved) suppressClickRef.current = true
        dragRef.current = null
    }

    function handleClick() {
        if (suppressClickRef.current) {
            suppressClickRef.current = false
            return
        }
        if (interactive) onMiss()
    }

    /** 固定レイヤーの上でホイールしても、下のページがスクロールするようにする */
    function forwardWheel(event: ReactWheelEvent) {
        scrollerRef.current?.scrollBy({ left: event.deltaX, top: event.deltaY })
    }

    function renderHotspots(fixedId: string | null, origin: { x: number; y: number }) {
        return (hotspotsByFixed.get(fixedId) ?? []).map(({ action, bbox }) => (
            <div
                key={`${action.kind}-${action.sourceLayerNodeId}`}
                className={`${styles.hotspot} ${highlightHotspots ? styles.hotspotVisible : ""}`}
                data-hotspot={action.kind}
                style={{ left: bbox.x - origin.x, top: bbox.y - origin.y, width: bbox.width, height: bbox.height }}
                onClick={(e) => {
                    e.stopPropagation()
                    if (suppressClickRef.current) {
                        suppressClickRef.current = false
                        return
                    }
                    if (interactive) onHotspot(action)
                }}
            />
        ))
    }

    return (
        <div
            className={styles.frame}
            style={{ pointerEvents: interactive ? "auto" : "none" }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onClick={handleClick}
        >
            <div ref={scrollerRef} className={styles.scroller} style={overflow} onScroll={placeStickyLayers}>
                <div className={styles.content} style={{ width: page.width, height: page.height }}>
                    {src && <img className={styles.pageImage} src={src} width={page.width} height={page.height} alt={element.name} draggable={false} />}
                    {renderHotspots(null, { x: 0, y: 0 })}

                    {/* それだけでスクロールするコンポーネント（はみ出した部分も含めた中身を、見える枠の中でスクロールする） */}
                    {scrollLayers.map((layer) => {
                        const image = scrollImages.get(layer.figmaId)
                        const frame = scrollViewportRect(layer.bbox, image?.clip ?? null, page)
                        const offset = { x: frame.x - layer.bbox.x, y: frame.y - layer.bbox.y }
                        return (
                            <div
                                key={layer.layerNodeId}
                                className={styles.scrollLayer}
                                data-scroll-layer={layer.direction}
                                ref={(el) => {
                                    // 最初は、元のデザインと同じ位置が見えるようにする
                                    if (!el || initializedLayersRef.current.has(layer.layerNodeId)) return
                                    initializedLayersRef.current.add(layer.layerNodeId)
                                    el.scrollLeft = Math.max(0, offset.x)
                                    el.scrollTop = Math.max(0, offset.y)
                                }}
                                style={{
                                    left: frame.x, top: frame.y, width: frame.width, height: frame.height,
                                    overflowX: layer.direction === "vertical" ? "hidden" : "auto",
                                    overflowY: layer.direction === "horizontal" ? "hidden" : "auto",
                                }}
                            >
                                <div
                                    className={styles.scrollLayerContent}
                                    style={{
                                        width: layer.bbox.width, height: layer.bbox.height,
                                        marginLeft: Math.max(0, -offset.x), marginTop: Math.max(0, -offset.y),
                                    }}
                                >
                                    {image && (
                                        <img
                                            className={styles.pageImage}
                                            src={image.src}
                                            width={layer.bbox.width}
                                            height={layer.bbox.height}
                                            alt=""
                                            draggable={false}
                                        />
                                    )}
                                    {renderHotspots(layer.layerNodeId, layer.bbox)}
                                </div>
                            </div>
                        )
                    })}

                    {/* スクロールするコンポーネントの中の固定レイヤー（元の位置のまま、中身の上に重ねる） */}
                    {componentFixedLayers.map(({ id, figmaId, bbox }) => (
                        <div
                            key={id}
                            className={styles.fixedLayer}
                            data-component-fixed={figmaId}
                            style={{ left: bbox.x, top: bbox.y, width: bbox.width, height: bbox.height }}
                        >
                            {fixedSrcs.get(figmaId) && (
                                <img
                                    className={styles.pageImage}
                                    src={fixedSrcs.get(figmaId)}
                                    width={page.width}
                                    height={page.height}
                                    alt=""
                                    draggable={false}
                                    style={{ position: "absolute", left: -bbox.x, top: -bbox.y }}
                                />
                            )}
                            {renderHotspots(id, bbox)}
                        </div>
                    ))}
                </div>
            </div>

            {pageFixedLayers.map(({ id, figmaId, bbox, pos }) => (
                <div
                    key={id}
                    className={styles.fixedLayer}
                    style={{ left: pos.left, top: pos.top, width: bbox.width, height: bbox.height }}
                    onWheel={forwardWheel}
                >
                    {fixedSrcs.get(figmaId) && (
                        <img
                            className={styles.pageImage}
                            src={fixedSrcs.get(figmaId)}
                            width={page.width}
                            height={page.height}
                            alt=""
                            draggable={false}
                            style={{ position: "absolute", left: -bbox.x, top: -bbox.y }}
                        />
                    )}
                    {renderHotspots(id, bbox)}
                </div>
            ))}

            {/* 端に来たら止まるレイヤー（最初はページと一緒に動き、端に来たらそこで止まる。位置は placeStickyLayers で決める） */}
            {stickyViews.map(({ id, figmaId, bbox, sticky }) => (
                <div
                    key={id}
                    ref={(el) => {
                        if (el) stickyElsRef.current.set(id, el)
                        else stickyElsRef.current.delete(id)
                    }}
                    className={styles.fixedLayer}
                    data-sticky-layer={sticky.edge}
                    style={{ left: bbox.x - initialScroll.x, top: bbox.y - initialScroll.y, width: bbox.width, height: bbox.height }}
                    onWheel={forwardWheel}
                >
                    {fixedSrcs.get(figmaId) && (
                        <img
                            className={styles.pageImage}
                            src={fixedSrcs.get(figmaId)}
                            width={page.width}
                            height={page.height}
                            alt=""
                            draggable={false}
                            style={{ position: "absolute", left: -bbox.x, top: -bbox.y }}
                        />
                    )}
                    {renderHotspots(id, bbox)}
                </div>
            ))}
        </div>
    )
}
