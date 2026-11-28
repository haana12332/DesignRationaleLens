/**
 * GUI の属性（attribute テーブルの 1 行）と、それに付く設計根拠（DesignDecisions の 1 行）。
 * 属性は列ではなく「1 属性 = 1 行」で持つ（EAV）。
 */

/** figma: Figma から取り込んだ値 / manual: 研究者が入力した値 */
export type AttributeOrigin = 'figma' | 'manual'

/** 属性の持ち主。ノード（レイヤー）かリンク（遷移）のどちらか一方 */
export type AttributeOwner = { kind: 'node'; nodeId: string } | { kind: 'link'; linkId: string }

/** attribute テーブルの 1 行 */
export type GuiAttribute = {
    id: string
    /** 属性が付くノード（layer_nodes.id） */
    layerNodeId: string
    /** attribute_type（例: fill） */
    attributeType: string
    /** 形は attribute_type ごとに決まる。「値なし」の属性は null */
    value: unknown
    /** この属性に影響を与えている別の属性（attribute.id）。なければ null */
    sourceAttributeId: string | null
}

/** これから保存する属性（id はまだない） */
export type AttributeDraft = {
    layerNodeId: string
    attributeType: string
    value: unknown
}

/**
 * 設計根拠。属性 1 つに付き、判断型を 1 つ持つ。
 * 中身は最初はコメント（テキスト）だけ。
 */
export type DesignDecision = {
    id: string
    attributeId: string
    /** 判断型の code（例: static_property） */
    determineType: string
    comment: string
    createdAt: string
    updatedAt: string
}
