import { defineAttributeType } from '../entities/AttributeType'
import { v } from '../entities/AttributeValue'
import { defineDecisionType } from '../entities/DesignDecisionType'

/**
 * #11 データ入力の設計判断（data_input）
 * 入力フィールドの仕様・選択の制約・検証ルールを決定する判断。
 */
const manualNode = {
    owners: ['node'], nodeKinds: null, layerTypes: ['molecule', 'atom'], figmaOrigin: false,
} as const

export const dataInput = defineDecisionType({
    code: 'data_input',
    order: 11,
    name: 'データ入力の設計判断',
    definition: '入力フィールドの仕様・選択の制約・検証ルールを決定する判断',
    reviewQuestions: '何をどう入力すればいいのか？ なぜその制限なのか？',
    attributeTypes: [
        // 形は未定
        defineAttributeType({ ...manualNode, code: 'input_format', definition: '入力フィールドの仕様', value: v.undecided() }),
        defineAttributeType({ ...manualNode, code: 'selection_rule', definition: '選択の制約', value: v.undecided() }),
        defineAttributeType({ ...manualNode, code: 'validation_rule', definition: '検証ルール', value: v.undecided() }),
    ],
    record: {
        component: {
            places: ['molecule'],
            label: 'データ入力',
            fields: [{ key: 'comment', label: 'コメント', kind: 'text' }, { key: 'inputRules', label: '入力規則', kind: 'text' }],
        },
    },
})
