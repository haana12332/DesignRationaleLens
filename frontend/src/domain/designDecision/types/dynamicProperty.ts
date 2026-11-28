import { defineAttributeType } from '../entities/AttributeType'
import { v } from '../entities/AttributeValue'
import { defineDecisionType } from '../entities/DesignDecisionType'

/**
 * #4 動的プロパティの調整判断（dynamic_property）
 * 条件に応じた表示・非表示、スクロール時の挙動、レスポンシブ対応など、動的な振る舞いを決定する判断。
 */
const manualNode = {
    owners: ['node'], nodeKinds: null,
    layerTypes: ['template', 'organism', 'molecule', 'atom'], figmaOrigin: false,
} as const

export const dynamicProperty = defineDecisionType({
    code: 'dynamic_property',
    order: 4,
    name: '動的プロパティの調整判断',
    definition: '条件に応じた表示・非表示、スクロール時の挙動、レスポンシブ対応など、動的な振る舞いを決定する判断',
    reviewQuestions: 'どのような条件で表示が切り替わるのか？ 枠が広がると中はどうなるのか？',
    attributeTypes: [
        // 形は未定
        defineAttributeType({ ...manualNode, code: 'visibility', definition: '表示・非表示の条件', value: v.undecided() }),
        defineAttributeType({ ...manualNode, code: 'scroll_behavior', definition: 'スクロール時の挙動', value: v.undecided() }),
        defineAttributeType({ ...manualNode, code: 'responsive', definition: 'レスポンシブ対応', value: v.undecided() }),
    ],
    record: {
        attribute: { places: ['template', 'organism', 'molecule', 'atom'], label: '動的プロパティ', fields: [{ key: 'comment', label: 'コメント', kind: 'text' }] },
    },
})
