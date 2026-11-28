import { defineAttributeType } from '../entities/AttributeType'
import { v } from '../entities/AttributeValue'
import { defineDecisionType } from '../entities/DesignDecisionType'

/**
 * #7 クラス・デザイントークンの目的の明示（class_or_token_purpose）
 * クラスやデザイントークンに名前を付け、その目的と使用意図を明示する判断。
 */

/** class_or_token は #7 と #8 の両方の判断型が付く。定義はここに 1 つだけ置き、#8 から参照する */
export const classOrTokenAttribute = defineAttributeType({
    code: 'class_or_token', definition: '使っているクラス・デザイントークン', owners: ['node'], nodeKinds: null,
    layerTypes: null, figmaOrigin: false,
    value: v.undecided(), // 形は未定
})

export const classOrTokenPurpose = defineDecisionType({
    code: 'class_or_token_purpose',
    order: 7,
    name: 'クラス・デザイントークンの目的の明示',
    definition: 'クラスやデザイントークンに名前を付け、その目的と使用意図を明示する判断',
    reviewQuestions: 'このクラスの目的は？ 使用場所は？',
    attributeTypes: [classOrTokenAttribute],
    // クラスはコンポーネント（左）、デザイントークンは属性（右）に記録する
    record: {
        component: {
            places: ['template', 'organism', 'molecule', 'atom'],
            label: 'クラスの目的',
            fields: [{ key: 'comment', label: '採用理由', kind: 'text' }, { key: 'classGui', label: 'クラスの GUI', kind: 'image' }, { key: 'definition', label: '定義', kind: 'text' }],
        },
        attribute: { places: ['template', 'organism', 'molecule', 'atom'], label: 'トークンの目的', fields: [{ key: 'comment', label: '採用理由', kind: 'text' }] },
    },
})
