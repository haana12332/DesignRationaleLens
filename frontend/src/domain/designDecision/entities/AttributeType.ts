import type { LayerType } from '@/domain/layerTree'
import type { ValueSchema } from './AttributeValue'

/** Figma のノードの種類 */
export type NodeKind = 'frame' | 'rectangle' | 'ellipse' | 'vector' | 'text' | 'image'

export const NODE_KINDS: readonly NodeKind[] = ['frame', 'rectangle', 'ellipse', 'vector', 'text', 'image']

/** 属性の持ち主の種類 */
export type AttributeOwnerKind = 'node' | 'link'

/**
 * 属性の種類（attribute_type）1 つ分の定義。
 * 「値の形」と「どのノード・リンクに付けられるか」を持つ。
 */
export type AttributeTypeDefinition<Code extends string = string, Value = unknown> = {
    /** attribute_type（例: fill） */
    code: Code
    /** 定義 */
    definition: string
    /** ノード・リンクのどちらに付くか */
    owners: readonly AttributeOwnerKind[]
    /** 付けられるノードの種類。null ならすべて */
    nodeKinds: readonly NodeKind[] | null
    /** 付けられるノードの層。null ならすべて */
    layerTypes: readonly LayerType[] | null
    /** Figma 由来の属性か（Figma から取り込めるのはこれだけ） */
    figmaOrigin: boolean
    /** 値の形 */
    value: ValueSchema<Value>
}

/** 型推論を効かせるための薄いヘルパー（中身はそのまま返す） */
export function defineAttributeType<Code extends string, Value>(
    definition: AttributeTypeDefinition<Code, Value>,
): AttributeTypeDefinition<Code, Value> {
    return definition
}

// 表でよく出てくる組み合わせ
export const FILLABLE: readonly NodeKind[] = ['frame', 'rectangle', 'ellipse', 'vector', 'text']
export const STROKABLE: readonly NodeKind[] = ['frame', 'rectangle', 'ellipse', 'vector']
