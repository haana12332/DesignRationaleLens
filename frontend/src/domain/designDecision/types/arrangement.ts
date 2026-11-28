import { defineAttributeType } from '../entities/AttributeType'
import { v } from '../entities/AttributeValue'
import { defineDecisionType } from '../entities/DesignDecisionType'

/**
 * #6 オブジェクトの配置（順序・間隔）の判断（arrangement）
 * 画面内における要素の並び順と間隔を決定する判断（※Auto Layoutなどのレイアウト属性に紐づく）。
 */
const manualNode = {
    owners: ['node'], nodeKinds: null,
    layerTypes: ['template', 'organism', 'molecule'], figmaOrigin: false,
} as const

export const arrangement = defineDecisionType({
    code: 'arrangement',
    order: 6,
    name: 'オブジェクトの配置（順序・間隔）の判断',
    definition: '画面内における要素の並び順と間隔を決定する判断（※Auto Layoutなどのレイアウト属性に紐づく）',
    reviewQuestions: 'どうしてこの順序なのか？ なぜこの2つは近いのか？',
    attributeTypes: [
        // 形は未定
        defineAttributeType({ ...manualNode, code: 'order', definition: '並び順', value: v.undecided() }),
        defineAttributeType({ ...manualNode, code: 'gap', definition: '要素の間隔', value: v.undecided() }),
    ],
    record: {
        component: { places: ['template', 'organism', 'molecule'], label: '配置（順序・間隔）', fields: [{ key: 'comment', label: 'コメント', kind: 'text' }] },
    },
})
