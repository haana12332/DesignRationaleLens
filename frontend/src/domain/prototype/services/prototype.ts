import type { LayerNode } from '@/domain/layerTree'
import type { Overlay } from '@/domain/overlay'
import type {
    HistoryEntry,
    LayerPinMode,
    LayerScrollDirection,
    PageSettings,
    PrototypeState,
    ScreenTransition,
    ScrollDirection,
    StickyEdge,
    TransitionAnimation,
    TransitionKind,
} from '../entities/Prototype'

type Size = { width: number; height: number }
type Rect = { x: number; y: number; width: number; height: number }

// ----------------------------------------------------------------
// ページ設定
// ----------------------------------------------------------------

export function defaultPageSettings(artifactId: string): PageSettings {
    return {
        artifactId,
        viewportWidth: null,
        viewportHeight: null,
        scrollDirection: 'vertical',
        fixedLayerNodeIds: [],
        scrollLayers: [],
        stickyLayers: [],
    }
}

/** 保存されていなければ既定値を返す */
export function getPageSettings(state: PrototypeState, artifactId: string): PageSettings {
    return state.pageSettings.find((s) => s.artifactId === artifactId) ?? defaultPageSettings(artifactId)
}

export function upsertPageSettings(state: PrototypeState, settings: PageSettings): PrototypeState {
    const others = state.pageSettings.filter((s) => s.artifactId !== settings.artifactId)
    return { ...state, pageSettings: [...others, settings] }
}

/** レイヤーの「スクロール時に位置を固定」を切り替えた後のページ設定を返す */
export function withFixedLayer(settings: PageSettings, layerNodeId: string, fixed: boolean): PageSettings {
    const rest = settings.fixedLayerNodeIds.filter((id) => id !== layerNodeId)
    return { ...settings, fixedLayerNodeIds: fixed ? [...rest, layerNodeId] : rest }
}

// ----------------------------------------------------------------
// スクロール時の位置（一緒にスクロール / 常に固定 / 端に来たら固定）
// ----------------------------------------------------------------

/** レイヤーのスクロール時の位置 */
export function layerPinMode(settings: PageSettings, layerNodeId: string): LayerPinMode {
    if (settings.fixedLayerNodeIds.includes(layerNodeId)) return 'fixed'
    const sticky = (settings.stickyLayers ?? []).find((l) => l.layerNodeId === layerNodeId)
    if (sticky) return sticky.edge === 'top' ? 'sticky_top' : 'sticky_bottom'
    return 'scroll'
}

/** 端に来たら固定するレイヤーの「一度固定したら外さない」。設定がなければ null */
export function stickyKeepAfterStuck(settings: PageSettings, layerNodeId: string): boolean | null {
    return (settings.stickyLayers ?? []).find((l) => l.layerNodeId === layerNodeId)?.keepAfterStuck ?? null
}

/**
 * レイヤーのスクロール時の位置を設定する。「常に固定」と「端に来たら固定」はどちらか 1 つ。
 * keepAfterStuck を省くと、今の設定を引き継ぐ（新しく付けるときは、一度固定したら外さない）。
 */
export function withLayerPinMode(
    settings: PageSettings,
    layerNodeId: string,
    mode: LayerPinMode,
    keepAfterStuck?: boolean,
): PageSettings {
    const keep = keepAfterStuck ?? stickyKeepAfterStuck(settings, layerNodeId) ?? true
    const fixedLayerNodeIds = settings.fixedLayerNodeIds.filter((id) => id !== layerNodeId)
    const stickyLayers = (settings.stickyLayers ?? []).filter((l) => l.layerNodeId !== layerNodeId)
    if (mode === 'fixed') fixedLayerNodeIds.push(layerNodeId)
    if (mode === 'sticky_top' || mode === 'sticky_bottom') {
        stickyLayers.push({ layerNodeId, edge: mode === 'sticky_top' ? 'top' : 'bottom', keepAfterStuck: keep })
    }
    return { ...settings, fixedLayerNodeIds, stickyLayers }
}

/**
 * 端に来たら固定するレイヤーの、表示枠の中での上端の位置。
 * - naturalTop … スクロールに合わせて動いたときの位置（ページ上の y − スクロール量）
 * - 止める位置 … 上端なら上に固定されたヘッダーのすぐ下、下端なら下に固定されたタブバーのすぐ上
 * - スクロールしてレイヤーが止める位置まで来たら固定する。keepAfterStuck なら、一度固定したらスクロールで戻っても外さない
 */
export function stickyLayerPosition(input: {
    naturalTop: number
    height: number
    viewportHeight: number
    edge: StickyEdge
    /** 上端・下端に常に固定されているレイヤーの高さ（その内側で止める） */
    insets: { top: number; bottom: number }
    keepAfterStuck: boolean
    /** これまでに固定されたことがあるか */
    wasStuck: boolean
}): { top: number; stuck: boolean } {
    const { naturalTop, height, viewportHeight, edge, insets, keepAfterStuck, wasStuck } = input
    const anchor = edge === 'top' ? insets.top : viewportHeight - insets.bottom - height
    const reached = naturalTop <= anchor
    const stuck = reached || (keepAfterStuck && wasStuck)
    return { top: stuck ? anchor : naturalTop, stuck }
}

/** 表示枠の大きさ。未設定の辺はページの大きさを使う */
export function resolveViewportSize(settings: PageSettings, page: Size): Size {
    return {
        width: settings.viewportWidth ?? page.width,
        height: settings.viewportHeight ?? page.height,
    }
}

/** スクロール方向 → CSS の overflow */
export function scrollOverflow(direction: ScrollDirection): { overflowX: 'auto' | 'hidden'; overflowY: 'auto' | 'hidden' } {
    return {
        overflowX: direction === 'horizontal' || direction === 'both' ? 'auto' : 'hidden',
        overflowY: direction === 'vertical' || direction === 'both' ? 'auto' : 'hidden',
    }
}

// ----------------------------------------------------------------
// クリックしたときの動作（画面遷移かオーバレイのどちらか 1 つ）
// ----------------------------------------------------------------

export function findScreenTransition(state: PrototypeState, layerNodeId: string): ScreenTransition | null {
    return state.screenTransitions.find((t) => t.sourceLayerNodeId === layerNodeId) ?? null
}

export function findOverlay(state: PrototypeState, layerNodeId: string): Overlay | null {
    return state.overlays.find((o) => o.sourceLayerNodeId === layerNodeId) ?? null
}

/** レイヤーに付いている遷移の種類。何も付いていなければ null */
export function transitionKindOf(state: PrototypeState, layerNodeId: string): TransitionKind | null {
    if (findScreenTransition(state, layerNodeId)) return 'screen'
    if (findOverlay(state, layerNodeId)) return 'overlay'
    return null
}

/** 画面遷移を付ける。同じレイヤーのオーバレイは外す */
export function upsertScreenTransition(state: PrototypeState, transition: ScreenTransition): PrototypeState {
    const source = transition.sourceLayerNodeId
    return {
        ...state,
        screenTransitions: [...state.screenTransitions.filter((t) => t.sourceLayerNodeId !== source), transition],
        overlays: state.overlays.filter((o) => o.sourceLayerNodeId !== source),
    }
}

export function removeScreenTransition(state: PrototypeState, layerNodeId: string): PrototypeState {
    return { ...state, screenTransitions: state.screenTransitions.filter((t) => t.sourceLayerNodeId !== layerNodeId) }
}

/** オーバレイを付ける（id が同じものは置き換え）。同じ遷移元の画面遷移・別のオーバレイは外す */
export function upsertOverlay(state: PrototypeState, overlay: Overlay): PrototypeState {
    const source = overlay.sourceLayerNodeId
    return {
        ...state,
        screenTransitions: source ? state.screenTransitions.filter((t) => t.sourceLayerNodeId !== source) : state.screenTransitions,
        overlays: [
            ...state.overlays.filter((o) => o.id !== overlay.id && (source === null || o.sourceLayerNodeId !== source)),
            overlay,
        ],
    }
}

export function removeOverlay(state: PrototypeState, layerNodeId: string): PrototypeState {
    return { ...state, overlays: state.overlays.filter((o) => o.sourceLayerNodeId !== layerNodeId) }
}

/** 何らかの動作（画面遷移・オーバレイ）が付いているレイヤー */
export function actionSourceIds(state: PrototypeState): Set<string> {
    const ids = new Set(state.screenTransitions.map((t) => t.sourceLayerNodeId))
    for (const o of state.overlays) if (o.sourceLayerNodeId) ids.add(o.sourceLayerNodeId)
    return ids
}

/**
 * 存在しないページ・レイヤーを参照している設定を取り除く。
 * GUI 成果物を削除したときや、古いキャッシュを読み込んだときに使う。
 */
export function pruneDangling(
    state: PrototypeState,
    artifactIds: readonly string[],
    layerNodeIds: readonly string[],
): PrototypeState {
    const artifacts = new Set(artifactIds)
    const nodes = new Set(layerNodeIds)
    return {
        pageSettings: state.pageSettings
            .filter((s) => artifacts.has(s.artifactId))
            .map((s) => ({
                ...s,
                fixedLayerNodeIds: s.fixedLayerNodeIds.filter((id) => nodes.has(id)),
                scrollLayers: (s.scrollLayers ?? []).filter((l) => nodes.has(l.layerNodeId)),
                stickyLayers: (s.stickyLayers ?? []).filter((l) => nodes.has(l.layerNodeId)),
            })),
        screenTransitions: state.screenTransitions.filter(
            (t) =>
                nodes.has(t.sourceLayerNodeId) &&
                (t.action !== 'navigate' || (t.destinationArtifactId !== null && artifacts.has(t.destinationArtifactId))) &&
                (t.action !== 'scroll_to' || (t.destinationLayerNodeId !== null && nodes.has(t.destinationLayerNodeId))),
        ),
        overlays: state.overlays
            .filter(
                (o) =>
                    artifacts.has(o.screenArtifactId) &&
                    artifacts.has(o.overlayArtifactId) &&
                    (o.sourceLayerNodeId === null || nodes.has(o.sourceLayerNodeId)),
            )
            .map((o) => (o.closeLayerNodeId && !nodes.has(o.closeLayerNodeId) ? { ...o, closeLayerNodeId: null } : o)),
    }
}

// ----------------------------------------------------------------
// 固定レイヤー
// ----------------------------------------------------------------

/** nodeId 自身か祖先のうち、固定レイヤーに指定されている最も外側のものを返す */
export function findFixedAncestor(
    layerNodeId: string,
    fixedIds: readonly string[],
    nodes: readonly LayerNode[],
): string | null {
    const fixed = new Set(fixedIds)
    const byId = new Map(nodes.map((n) => [n.id, n]))
    let found: string | null = null
    let current = byId.get(layerNodeId)
    while (current) {
        if (fixed.has(current.id)) found = current.id
        current = current.parentId ? byId.get(current.parentId) : undefined
    }
    return found
}

/** 固定レイヤーのうち、別の固定レイヤーの内側にないものだけを返す（重ねて描画しないため） */
export function outermostFixedNodeIds(fixedIds: readonly string[], nodes: readonly LayerNode[]): string[] {
    return fixedIds.filter((id) => findFixedAncestor(id, fixedIds, nodes) === id)
}

/**
 * 固定レイヤーを表示枠のどこに置くか。
 * ページの上半分にあるものは上端基準（ヘッダー）、下半分にあるものは下端基準（タブバー）で固定する。
 */
export function fixedLayerPosition(bbox: Rect, page: Size, viewport: Size): { left: number; top: number } {
    const centerY = bbox.y + bbox.height / 2
    const anchoredToBottom = centerY > page.height / 2 && page.height > viewport.height
    return {
        left: bbox.x,
        top: anchoredToBottom ? viewport.height - (page.height - bbox.y) : bbox.y,
    }
}

// ----------------------------------------------------------------
// コンポーネントのスクロール（カルーセルなど）
// ----------------------------------------------------------------

/** レイヤーのスクロールの向き。設定がなければ 'none' */
export function layerScrollDirection(settings: PageSettings, layerNodeId: string): ScrollDirection {
    return (settings.scrollLayers ?? []).find((l) => l.layerNodeId === layerNodeId)?.direction ?? 'none'
}

/** レイヤーのスクロールを設定する（'none' で外す） */
export function withScrollLayer(settings: PageSettings, layerNodeId: string, direction: ScrollDirection): PageSettings {
    const rest = (settings.scrollLayers ?? []).filter((l) => l.layerNodeId !== layerNodeId)
    return { ...settings, scrollLayers: direction === 'none' ? rest : [...rest, { layerNodeId, direction }] }
}

/** nodeId 自身か祖先のうち、ids に含まれる最も内側のものを返す（ホットスポットをどのスクロール領域に入れるか） */
export function findInnermostAncestor(layerNodeId: string, ids: readonly string[], nodes: readonly LayerNode[]): string | null {
    const set = new Set(ids)
    const byId = new Map(nodes.map((n) => [n.id, n]))
    let current = byId.get(layerNodeId)
    while (current) {
        if (set.has(current.id)) return current.id
        current = current.parentId ? byId.get(current.parentId) : undefined
    }
    return null
}

/**
 * スクロールするコンポーネントの「見える枠」（ページ座標）。
 * Figma でクリップしたフレームならその枠、そうでなければ中身の範囲をページの中に収めたもの。
 * 中身（content）がこの枠より大きい向きにだけスクロールできる。
 */
export function scrollViewportRect(content: Rect, clip: Rect | null, page: Size): Rect {
    const base = clip ?? content
    const x = Math.max(0, base.x)
    const y = Math.max(0, base.y)
    const right = Math.min(page.width, base.x + base.width)
    const bottom = Math.min(page.height, base.y + base.height)
    return { x, y, width: Math.max(0, right - x), height: Math.max(0, bottom - y) }
}

/** ドラッグを何 px 動かしたら向きを決めるか */
export const DRAG_AXIS_THRESHOLD = 6

/**
 * ドラッグの向きを決める（縦横どちらにも動かせるときは、マウスを大きく動かした向きに固定する）。
 * まだ決められないときは null、そのコンポーネントで動かせない向きなら 'page'（ページ側をスクロール）。
 */
export function dragAxis(dx: number, dy: number, direction: LayerScrollDirection): 'x' | 'y' | 'page' | null {
    if (Math.hypot(dx, dy) < DRAG_AXIS_THRESHOLD) return null
    const axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y'
    if (direction === 'both') return axis
    if (direction === 'horizontal') return axis === 'x' ? 'x' : 'page'
    return axis === 'y' ? 'y' : 'page'
}

// ----------------------------------------------------------------
// プレビューの画面遷移
// ----------------------------------------------------------------

export function reverseAnimation(animation: TransitionAnimation): TransitionAnimation {
    if (animation === 'slide_left') return 'slide_right'
    if (animation === 'slide_right') return 'slide_left'
    return animation
}

export function startHistory(artifactId: string): HistoryEntry[] {
    return [{ artifactId, arrivedWith: 'instant', scroll: { x: 0, y: 0 } }]
}

/** 別ページへ移動する。今のページのスクロール位置を覚えておく */
export function pushHistory(
    history: readonly HistoryEntry[],
    destinationArtifactId: string,
    animation: TransitionAnimation,
    currentScroll: { x: number; y: number },
): HistoryEntry[] {
    const updated = history.map((h, i) => (i === history.length - 1 ? { ...h, scroll: currentScroll } : h))
    return [...updated, { artifactId: destinationArtifactId, arrivedWith: animation, scroll: { x: 0, y: 0 } }]
}

/**
 * 前のページへ戻る。最初のページなら null。
 * アニメーションは、戻る操作自体に指定があればそれを、なければ来たときの逆向きを使う。
 */
export function popHistory(
    history: readonly HistoryEntry[],
    animation: TransitionAnimation,
): { history: HistoryEntry[]; animation: TransitionAnimation } | null {
    if (history.length <= 1) return null
    const leaving = history[history.length - 1]
    return {
        history: history.slice(0, -1),
        animation: animation !== 'instant' ? animation : reverseAnimation(leaving.arrivedWith),
    }
}
