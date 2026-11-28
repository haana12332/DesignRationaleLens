/**
 * 設計根拠の表示方法。プロジェクト作成時に決め、あとから変えない（比較検証の条件のため）。
 * - structure … 構造ベース：Atomic Design の層・コンポーネント・属性・リンクに沿って見せる
 * - timeline  … 時系列ベース：設計の判断を記録した順に見せる（今後作る）
 */
export type RationaleView = 'structure' | 'timeline'

export type Project = {
    id: string
    name: string
    rationaleView: RationaleView
    createdAt: string
}

export const DEFAULT_RATIONALE_VIEW: RationaleView = 'structure'

export const RATIONALE_VIEW_LABEL: Record<RationaleView, string> = {
    structure: '構造ベース',
    timeline: '時系列ベース',
}

export const RATIONALE_VIEW_DESCRIPTION: Record<RationaleView, string> = {
    structure: 'Atomic Design の層・コンポーネント・属性・リンクに沿って設計根拠を見せる',
    timeline: '設計の判断を記録した順に、時間の流れに沿って設計根拠を見せる',
}

/** まだ作っていない表示方法（選べるが、設計ページでは準備中と表示する） */
export const UNAVAILABLE_RATIONALE_VIEWS: ReadonlySet<RationaleView> = new Set([])
