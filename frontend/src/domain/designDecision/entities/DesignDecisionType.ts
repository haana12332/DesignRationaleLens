import type { LayerType } from '@/domain/layerTree'
import type { AttributeTypeDefinition } from './AttributeType'

/**
 * 設計根拠を何に付けるか（表示先: コンポーネント → 左 / 属性 → 右 / リンク → リンク線のコンテナ /
 * オーバレイ → オーバレイのコンテナ。オーバレイ設計は判断型ではなく独立した設計種別で、domain/overlay に決まりがある /
 * 状態 → 状態グループの 1 つの状態（左コンテナの「状態」欄。domain/stateGroup）
 */
export type RecordTarget = 'component' | 'attribute' | 'link' | 'overlay' | 'state'

/** 記録できる場所。層ノードは層、状態遷移リンクは 'link' */
export type RecordPlace = LayerType | 'link'

/**
 * 記録する項目 1 つ分。
 * - text   … 文章（コメントなど）
 * - image  … 画像 1 枚
 * - images … 画像（複数枚）
 * - list   … 文字列のリスト（TODO リストなど）
 */
export type RecordField = {
    key: string
    label: string
    kind: 'text' | 'image' | 'images' | 'list'
    /**
     * メインのコメント（一覧の本文・DB の content・操作ログのコメントの入れ先）。
     * 印がなければ先頭の text 項目。メインの文章が先頭でないときに付ける
     */
    main?: boolean
}

/** 判断型を、ある対象（コンポーネント・属性・リンク）に記録するときの決まり */
export type RecordSpec = {
    /** この判断型を記録できる場所（層 × 判断型の表） */
    places: readonly RecordPlace[]
    /** 表示名（同じ判断型でも対象で呼び方が変わるとき。例: クラス目的 / トークン目的） */
    label?: string
    /** 記録する項目（この順に並ぶ）。main の印がある text 項目、なければ先頭の text 項目がメインのコメントになる */
    fields: readonly RecordField[]
    /** 画像（複数枚）の項目を自動で足すか（既定は足す）。false なら fields だけを記録する */
    images?: boolean
}

/**
 * 設計時の判断型（11 種）1 つ分の定義。
 * 個々の判断型は domain/designDecision/types/ に 1 ファイルずつ置き、
 * その判断型が付く属性（attribute_type）と、その値の形もそこで定義する。
 */
export type DecisionTypeDefinition<Code extends string = string> = {
    /** DetermineTypes の名前（DB の design_decision_types.code と同じ） */
    code: Code
    /** 表の # */
    order: number
    /** 用語 */
    name: string
    /** 英語名（docs/domain.md の表。操作ログ（edit recod）にもこの名前で書き出される。例: objectPurposeDetermineType） */
    englishName: string
    /** 操作ログで使われることがある別名（版による綴りの違いなど） */
    logAliases?: readonly string[]
    /** 属性の設計根拠の見出しを、判断型の名前ではなくプロパティ名から作るか（例:「サイズの調整」） */
    propertyHeading?: boolean
    /** 定義・対象内容 */
    definition: string
    /** レビュー者が抱く疑問（代表例） */
    reviewQuestions: string
    /** この判断型が付く属性 */
    attributeTypes: readonly AttributeTypeDefinition[]
    /** 設計根拠として記録するときの決まり。ない判断型は（まだ）記録できない */
    record?: Partial<Record<RecordTarget, RecordSpec>>
}

/** 型推論を効かせるための薄いヘルパー（中身はそのまま返す） */
export function defineDecisionType<Code extends string>(
    definition: DecisionTypeDefinition<Code>,
): DecisionTypeDefinition<Code> {
    return definition
}
