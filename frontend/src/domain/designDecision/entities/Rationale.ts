import type { RecordTarget } from './DesignDecisionType'

/**
 * 設計根拠 1 件（rationale_comments の 1 行）。
 * 判断型ごとに記録する項目が違うので、項目の値は payload に「項目の key → 値」で持つ。
 */

/** 画像 1 枚。ブラウザで縮小した data URL */
export type RationaleImage = { dataUrl: string }

/** 項目の値。text → 文字列 / list → 文字列の配列 / image → 画像（なければ null） / images → 画像の配列 */
export type RationaleFieldValue = string | string[] | RationaleImage | RationaleImage[] | null

export type RationalePayload = Record<string, RationaleFieldValue>

export type Rationale = {
    id: string
    /** 判断型の code（例: object_creation） */
    determineType: string
    /** 付け先の種類 */
    target: RecordTarget
    /** メインのコメント（payload の先頭の text 項目と同じ。一覧や検索用） */
    content: string
    payload: RationalePayload
    /** 属性に付いているとき、その属性 */
    attributeId: string | null
    attributeType: string | null
    /** 操作内容（時系列ビュー専用）。構造ビューでは使わない */
    operationContent: string | null
    /** プロジェクトへの直接紐づけ（一括インポート時に設定） */
    projectId: string | null
    /**
     * 付いている要素（コンポーネントはその要素、属性はその属性の要素、リンクは起点の要素）。
     * 時系列型の一覧でだけ入る。未紐づけ・ほかの一覧では null / なし
     */
    targetLayerNodeId?: string | null
    createdAt: string
    updatedAt: string
}
