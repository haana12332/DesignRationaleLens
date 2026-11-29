/**
 * 状態グループ。
 * 状態（バリアント）を持つコンポーネントは、別の状態を別ページのコンポーネントとして置き、
 * 状態遷移リンクで結んでいる（例: P_home の O_header と P_home_menu の O_header）。
 * そのままでは設計根拠が状態ごとのノードに分かれるので、「同じコンポーネントの状態」としてまとめ、
 * 構造型ビューで 1 つのコンテナに並べる。設計根拠そのものは今までどおりノードごとに付く。
 */

/** 状態 1 つ（= レイヤーノード 1 つ） */
export type ComponentState = {
    id: string
    layerNodeId: string
    /** 状態名（例: 通常 / メニュー開） */
    stateName: string
    /** 基本状態。状態によらない（すべての状態に共通の）設計根拠は、このノードに記録する */
    isBase: boolean
    sortOrder: number
}

export type ComponentStateGroup = {
    id: string
    /** グループ名（ふつうはコンポーネント名） */
    name: string
    states: ComponentState[]
}

/** 状態を 1 つも選んでいない（新しく作るときの元のノードの）既定の状態名 */
export const DEFAULT_BASE_STATE_NAME = '通常'

/** 状態にできる層（状態の設計判断の付け先と同じ） */
export const STATEFUL_LAYERS = ['organism', 'molecule', 'atom'] as const
