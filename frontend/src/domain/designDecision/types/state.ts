import { defineAttributeType } from '../entities/AttributeType'
import { v } from '../entities/AttributeValue'
import { defineDecisionType } from '../entities/DesignDecisionType'

/**
 * #10 状態の設計判断（state）
 * オブジェクトに追加するバリアント（状態）とその発生条件を決定する判断。
 *
 * 未決事項: 1 つのノードに状態が複数あるとき「同じ attribute_type は 1 行だけ」の例外にするか、
 * 状態ごとに変わる属性の値（ホバー時の fill など）をどう持つか。SVG 取り込み仕様とあわせて決める。
 */
export const state = defineDecisionType({
    code: 'state',
    order: 10,
    name: '状態の設計判断',
    definition: 'オブジェクトに追加するバリアント（状態）とその発生条件を決定する判断',
    reviewQuestions: 'この状態はいつ現れるのか？',
    attributeTypes: [
        defineAttributeType({
            code: 'variant', definition: 'バリアント（状態）とその発生条件', owners: ['node'], nodeKinds: null,
            layerTypes: ['organism', 'molecule', 'atom'], figmaOrigin: false,
            value: v.undecided(), // 形は未定
        }),
    ],
    record: {
        component: { places: ['organism', 'molecule', 'atom'], label: '状態', fields: [{ key: 'comment', label: 'コメント', kind: 'text' }] },
    },
})
