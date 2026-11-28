import { defineDecisionType } from '../entities/DesignDecisionType'
import { classOrTokenAttribute } from './classOrTokenPurpose'

/**
 * #8 既存クラス・デザイントークンの使用判断（class_or_token_reuse）
 * 既存のクラスやデザイントークンをそのまま流用するかどうかを決定する判断。
 * 属性は #7 と共通の class_or_token（定義は classOrTokenPurpose.ts）。
 */
export const classOrTokenReuse = defineDecisionType({
    code: 'class_or_token_reuse',
    order: 8,
    name: '既存クラス・デザイントークンの使用判断',
    definition: '既存のクラスやデザイントークンをそのまま流用するかどうかを決定する判断',
    reviewQuestions: '採用理由は？',
    attributeTypes: [classOrTokenAttribute],
    // #7 と同じく、クラスはコンポーネント（左）、デザイントークンは属性（右）に記録する。
    // 記録する項目は未定のため、まずは採用理由（コメント）だけを記録する
    record: {
        component: { places: ['template', 'organism', 'molecule', 'atom'], label: 'クラスの流用', fields: [{ key: 'comment', label: '採用理由', kind: 'text' }] },
        attribute: { places: ['template', 'organism', 'molecule', 'atom'], label: 'トークンの流用', fields: [{ key: 'comment', label: '採用理由', kind: 'text' }] },
    },
})
