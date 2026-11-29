import { defineAttributeType } from '../entities/AttributeType'
import { v } from '../entities/AttributeValue'
import { defineDecisionType } from '../entities/DesignDecisionType'

/**
 * #6 オブジェクトの配置(順序・間隔)の判断（arrangement）
 * オブジェクトの中にある複数のオブジェクトの並び順と間隔を決める判断。
 * 出典: スプレッドシート「[重要]設計時の判断型一覧」。一覧表では、テンプレート・有機体・分子で起きる。
 */
const manualNode = {
    owners: ['node'], nodeKinds: null,
    layerTypes: ['template', 'organism', 'molecule'], figmaOrigin: false,
} as const

export const arrangement = defineDecisionType({
    code: 'arrangement',
    order: 6,
    name: 'オブジェクトの配置(順序・間隔)の判断',
    englishName: 'arrangementDetermineType',
    definition: 'オブジェクトの中にある複数のオブジェクトの並び順と間隔を決める判断',
    reviewQuestions: '配置順序の理由は？ 間隔幅の理由は？',
    attributeTypes: [
        // 形は未定
        defineAttributeType({ ...manualNode, code: 'order', definition: '並び順', value: v.undecided() }),
        defineAttributeType({ ...manualNode, code: 'gap', definition: '要素の間隔', value: v.undecided() }),
    ],
    record: {
        component: { places: ['template', 'organism', 'molecule'], label: '配置（順序・間隔）', fields: [{ key: 'comment', label: 'コメント', kind: 'text' }] },
    },
})
