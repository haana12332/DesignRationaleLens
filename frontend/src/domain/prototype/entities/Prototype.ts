import type { Overlay } from '@/domain/overlay'

/**
 * プロトタイプモードの設定。Figma のプロトタイプ機能にならい、
 * 「どのレイヤーをクリックすると何が起きるか」と「ページをどうスクロールさせるか」を持つ。
 * クリックしたときの動作は、画面遷移（ScreenTransition）かオーバレイ（Overlay）のどちらか 1 つ。
 */

/** 表示枠からはみ出した部分をスクロールできる方向 */
export type ScrollDirection = 'none' | 'vertical' | 'horizontal' | 'both'

/**
 * 画面遷移の動作
 * - navigate  … 別のページへ移動
 * - back      … 直前のページへ戻る
 * - scroll_to … 同じページ内のレイヤーまでスクロール
 */
export type ScreenTransitionAction = 'navigate' | 'back' | 'scroll_to'

/** ページ切り替えのアニメーション */
export type TransitionAnimation = 'instant' | 'dissolve' | 'slide_left' | 'slide_right'

/** クリックしたときの遷移の種類 */
export type TransitionKind = 'screen' | 'overlay'

/** それだけでスクロールするコンポーネントの向き */
export type LayerScrollDirection = Exclude<ScrollDirection, 'none'>

/** それだけでスクロールするコンポーネント（横に並んだカード・縦横に動かせる地図など） */
export type ScrollLayer = {
    layerNodeId: string
    direction: LayerScrollDirection
}

/** スクロールで表示枠のどちらの端に来たら止めるか */
export type StickyEdge = 'top' | 'bottom'

/**
 * 「表示枠の端に来たら、その場で止まる」レイヤー（Figma の Sticky にあたる）。
 * 最初はほかの要素と一緒にスクロールし、スクロールしてレイヤーが端に来たらそこに固定する。
 * 例: 商品詳細の「カートに入れる」ボタン。下端に来たら固定し、以降はずっと表示する。
 */
export type StickyLayer = {
    layerNodeId: string
    edge: StickyEdge
    /** true: 一度固定したら、スクロールで戻っても固定したまま / false: 元の位置に戻ったら固定を外す */
    keepAfterStuck: boolean
}

/** ページ（GuiElement）ごとのプレビュー設定 */
export type PageSettings = {
    /** GuiElement.id */
    artifactId: string
    /** プレビュー時の表示枠の幅。null ならページの幅 */
    viewportWidth: number | null
    /** プレビュー時の表示枠の高さ。null ならページの高さ */
    viewportHeight: number | null
    scrollDirection: ScrollDirection
    /** スクロールしても表示枠に対して位置が固定されるレイヤー（ヘッダー・タブバーなど） */
    fixedLayerNodeIds: string[]
    /** ページの中で、それだけでスクロールするコンポーネント */
    scrollLayers: ScrollLayer[]
    /** 表示枠の端に来たら止まるレイヤー */
    stickyLayers: StickyLayer[]
}

/** レイヤーに付ける画面遷移（1 レイヤーにつき 1 つ。同じレイヤーにオーバレイは付けない） */
export type ScreenTransition = {
    /** クリックされる側の LayerNode.id */
    sourceLayerNodeId: string
    trigger: 'click'
    action: ScreenTransitionAction
    /** navigate のときの移動先 GuiElement.id */
    destinationArtifactId: string | null
    /** scroll_to のときのスクロール先 LayerNode.id */
    destinationLayerNodeId: string | null
    animation: TransitionAnimation
}

/** プロジェクト全体のプロトタイプ設定 */
export type PrototypeState = {
    pageSettings: PageSettings[]
    screenTransitions: ScreenTransition[]
    overlays: Overlay[]
}

/** プレビュー中の履歴の 1 件 */
export type HistoryEntry = {
    artifactId: string
    /** このページに来たときのアニメーション（戻るときに逆向きで使う） */
    arrivedWith: TransitionAnimation
    /** 別ページへ移動する直前のスクロール位置（戻ったときに復元する） */
    scroll: { x: number; y: number }
}

export const EMPTY_PROTOTYPE: PrototypeState = { pageSettings: [], screenTransitions: [], overlays: [] }

export const SCROLL_DIRECTION_LABEL: Record<ScrollDirection, string> = {
    none: 'スクロールなし',
    vertical: '縦スクロール',
    horizontal: '横スクロール',
    both: '縦横スクロール',
}

/** レイヤーのスクロール時の位置（パネルの選択肢） */
export type LayerPinMode = 'scroll' | 'fixed' | 'sticky_bottom' | 'sticky_top'

export const LAYER_PIN_MODE_LABEL: Record<LayerPinMode, string> = {
    scroll: 'ほかの要素と一緒にスクロール',
    fixed: '常に固定（ヘッダー・タブバーなど）',
    sticky_bottom: '下端に来たらその場で固定',
    sticky_top: '上端に来たらその場で固定',
}

export const TRANSITION_KIND_LABEL: Record<TransitionKind, string> = {
    screen: '画面遷移',
    overlay: 'オーバレイ',
}

export const ACTION_LABEL: Record<ScreenTransitionAction, string> = {
    navigate: 'ページへ移動',
    back: '前のページに戻る',
    scroll_to: 'スクロールして移動',
}

export const ANIMATION_LABEL: Record<TransitionAnimation, string> = {
    instant: '即時',
    dissolve: 'ディゾルブ',
    slide_left: 'スライド（左へ）',
    slide_right: 'スライド（右へ）',
}

/** よく使う表示枠サイズ */
export const VIEWPORT_PRESETS: readonly { label: string; width: number; height: number }[] = [
    { label: 'iPhone 17', width: 402, height: 874 },
    { label: 'iPhone 15', width: 393, height: 852 },
    { label: 'iPhone SE', width: 375, height: 667 },
    { label: 'Android', width: 360, height: 800 },
    { label: 'iPad', width: 820, height: 1180 },
    { label: 'Desktop', width: 1440, height: 900 },
]
