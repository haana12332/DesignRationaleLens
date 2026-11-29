import { defineAttributeType } from '../entities/AttributeType'
import { v } from '../entities/AttributeValue'
import { defineDecisionType } from '../entities/DesignDecisionType'

/**
 * #5 動的プロパティの調整判断（dynamic_property）
 * スクロール時の挙動やレスポンシブ対応など、オブジェクトの動的な振る舞いを決める判断。
 * 出典: スプレッドシート「[重要]設計時の判断型一覧」。一覧表では、テンプレート〜原子で起きる。
 */
const manualNode = {
    owners: ['node'], nodeKinds: null,
    layerTypes: ['template', 'organism', 'molecule', 'atom'], figmaOrigin: false,
} as const

export const dynamicProperty = defineDecisionType({
    code: 'dynamic_property',
    order: 5,
    name: '動的プロパティの調整判断',
    englishName: 'dynamicPropertyDetermineType',
    // 属性の設計根拠の見出しはプロパティ名から作る（例: サイズの調整）
    propertyHeading: true,
    definition: 'スクロール時の挙動やレスポンシブ対応など、オブジェクトの動的な振る舞いを決める判断',
    reviewQuestions: 'スクロール時にこの挙動を選んだ理由は？ 枠が広がると中はどうなるのか？',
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
