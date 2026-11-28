/**
 * オーバレイ設計。
 * メインの文脈（画面）を維持したまま、一時的に追加のレイヤー（情報・操作）を重ねて表示するもの。
 * 例: ErrorToast、ポップアップ、ハンバーガーメニューで開くメニュー。
 *
 * 状態設計（画面の一部が変化する）とは違い、元の画面の「上に重なる」。
 * 重ねる UI は、Import した GUI 成果物（例: O_ErrorToast）をそのまま使う。
 */

/** トリガー（契機） */
export type OverlayTriggerType = 'user_action' | 'system_event'

/** 出現のアニメーション */
export type OverlayAppearance = 'fade_in' | 'slide_in' | 'popup'

/** 消失（クローズ）の条件。複数を同時に選べる */
export type OverlayDismiss = { type: 'timeout'; ms: number } | { type: 'outside_click' } | { type: 'close_button' }

export type OverlayDismissType = OverlayDismiss['type']

export type Overlay = {
    id: string
    /** 表示名（ふつうは重ねる UI の成果物の名前） */
    name: string
    /** 重ねる先の画面（GuiElement.id） */
    screenArtifactId: string
    /** 重ねる UI（GuiElement.id） */
    overlayArtifactId: string
    /** 遷移元コンポーネント（LayerNode.id）。システムイベントのときは空でもよい */
    sourceLayerNodeId: string | null
    trigger: { type: OverlayTriggerType; detail: string }
    appearance: OverlayAppearance
    /** コンテキストの保持。オーバレイの定義そのものなので常に保持する */
    contextPreserved: true
    dismiss: OverlayDismiss[]
    /** 「×」にする、重ねる UI の中のレイヤー（LayerNode.id）。null なら右上に × を自動で付ける */
    closeLayerNodeId: string | null
}

export const TRIGGER_LABEL: Record<OverlayTriggerType, string> = {
    user_action: 'ユーザー操作',
    system_event: 'システムイベント',
}

export const APPEARANCE_LABEL: Record<OverlayAppearance, string> = {
    fade_in: 'フェードイン',
    slide_in: 'スライドイン',
    popup: 'ポップアップ',
}

export const DISMISS_LABEL: Record<OverlayDismissType, string> = {
    timeout: '時間経過',
    outside_click: '背景（オーバレイの外）を押す',
    close_button: '×ボタンを押す',
}

/** コンテキストの保持は固定値。表示だけする */
export const CONTEXT_PRESERVED_LABEL = '保持する'

/** 時間経過を選んだときの初期値 */
export const DEFAULT_TIMEOUT_MS = 3000
