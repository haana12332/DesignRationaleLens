import type { LayerType } from '@/domain/layerTree'
import type { AttributeOrigin } from '../entities/Attribute'
import type { AttributeTypeDefinition, NodeKind } from '../entities/AttributeType'
import type { DecisionTypeDefinition } from '../entities/DesignDecisionType'
import { DESIGN_DECISION_TYPES } from '../types'

/*
 * 属性と設計根拠の不変条件。DB 側（migrations/005 のトリガー）と同じ規則。
 * 「同じノード（リンク）に同じ attribute_type は 1 行だけ」は DB の一意制約で守る。
 */

/** すべての attribute_type（複数の判断型で共有するものは 1 つにまとめる） */
export const ATTRIBUTE_TYPES: readonly AttributeTypeDefinition[] = [
    ...new Map(DESIGN_DECISION_TYPES.flatMap((t) => t.attributeTypes).map((a) => [a.code, a])).values(),
]

export function findAttributeType(code: string): AttributeTypeDefinition | null {
    return ATTRIBUTE_TYPES.find((a) => a.code === code) ?? null
}

export function findDecisionType(code: string): DecisionTypeDefinition | null {
    return DESIGN_DECISION_TYPES.find((t) => t.code === code) ?? null
}

/** 英語名（例: objectCreationDetermineType）か、操作ログでの別名（以前の名前を含む）から判断型を引く */
export function findDecisionTypeByEnglishName(name: string): DecisionTypeDefinition | null {
    return DESIGN_DECISION_TYPES.find((t) => t.englishName === name || t.logAliases?.includes(name)) ?? null
}

/** その属性に付けられる判断型（例: class_or_token → トークン・クラスの設計判断） */
export function decisionTypesForAttribute(attributeType: string): DecisionTypeDefinition[] {
    return DESIGN_DECISION_TYPES.filter((t) => t.attributeTypes.some((a) => a.code === attributeType))
}

/** 設計根拠の判断型は、紐づく属性の attribute_type に対応するものに限る */
export function canAttachDecision(determineType: string, attributeType: string): boolean {
    return decisionTypesForAttribute(attributeType).some((t) => t.code === determineType)
}

/**
 * 属性の持ち主の情報。
 * nodeKind が null のノードは種類がまだ分からない（取り込み処理が node_kind を入れていない）ため、種類の検査を省く。
 */
export type AttributeOwnerInfo =
    | { kind: 'node'; nodeKind: NodeKind | null; layer: LayerType }
    | { kind: 'link' }

export type AttributeViolation =
    | 'unknown_attribute_type'  // 表にない attribute_type
    | 'owner_not_allowed'       // ノード／リンクのどちらに付くかが合わない
    | 'node_kind_not_allowed'   // node_kind に許されていない
    | 'layer_not_allowed'       // layer_type に許されていない
    | 'invalid_value'           // 値の形が合わない
    | 'figma_source_not_allowed' // Figma 由来でない属性を Figma から取り込もうとした

/** 属性 1 行が不変条件を満たしているか。違反がなければ空配列 */
export function validateAttribute(input: {
    attributeType: string
    owner: AttributeOwnerInfo
    value: unknown
    origin: AttributeOrigin
}): AttributeViolation[] {
    const type = findAttributeType(input.attributeType)
    if (!type) return ['unknown_attribute_type']

    const violations: AttributeViolation[] = []
    if (!type.owners.includes(input.owner.kind)) violations.push('owner_not_allowed')
    if (input.owner.kind === 'node') {
        const { nodeKind, layer } = input.owner
        if (type.nodeKinds && nodeKind !== null && !type.nodeKinds.includes(nodeKind)) violations.push('node_kind_not_allowed')
        if (type.layerTypes && !type.layerTypes.includes(layer)) violations.push('layer_not_allowed')
    }
    if (!type.value.parse(input.value).ok) violations.push('invalid_value')
    if (input.origin === 'figma' && !type.figmaOrigin) violations.push('figma_source_not_allowed')
    return violations
}
