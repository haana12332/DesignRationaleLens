import { defineAttributeType } from '../entities/AttributeType'
import { v } from '../entities/AttributeValue'
import { defineDecisionType } from '../entities/DesignDecisionType'

/**
 * #3 オブジェクトの目的の明示（object_purpose）
 * オブジェクト・状態・遷移リンクに名前を付け、その目的を明示する判断。
 * purpose はノードにも遷移リンクにも付く。
 */
export const objectPurpose = defineDecisionType({
    code: 'object_purpose',
    order: 3,
    name: 'オブジェクトの目的の明示',
    definition: 'オブジェクト・状態・遷移リンクに名前を付け、その目的を明示する判断',
    reviewQuestions: 'このオブジェクトの目的は？',
    attributeTypes: [
        defineAttributeType({
            code: 'purpose', definition: 'オブジェクト・リンクの目的', owners: ['node', 'link'], nodeKinds: null,
            layerTypes: null, figmaOrigin: false, value: v.string(),
        }),
    ],
    // 目的はコンポーネント（全層）と状態遷移リンクに記録する
    record: {
        component: { places: ['page', 'template', 'organism', 'molecule', 'atom'], label: 'オブジェクトの目的', fields: [{ key: 'comment', label: 'コメント', kind: 'text' }] },
        link: { places: ['link'], label: 'リンクの目的', fields: [{ key: 'comment', label: 'コメント', kind: 'text' }] },
    },
})
