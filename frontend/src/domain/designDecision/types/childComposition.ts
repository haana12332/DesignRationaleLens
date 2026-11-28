import { defineAttributeType } from '../entities/AttributeType'
import { v } from '../entities/AttributeValue'
import { defineDecisionType } from '../entities/DesignDecisionType'

/**
 * #2 各下位オブジェクトの必要性と組み合わせ採用判断（child_composition）
 * 設計対象に必要な下位オブジェクト（フレーム・分子・原子）を特定し、その組み合わせを採用するかを決定する判断。
 */
export const childComposition = defineDecisionType({
    code: 'child_composition',
    order: 2,
    name: '各下位オブジェクトの必要性と組み合わせ採用判断',
    definition: '設計対象に必要な下位オブジェクト（フレーム・分子・原子）を特定し、その組み合わせを採用するかを決定する判断',
    reviewQuestions: 'なぜこの組み合わせなのか？ なぜこれが必要なのか？',
    attributeTypes: [
        defineAttributeType({
            code: 'composition', definition: '下位オブジェクトの組み合わせ', owners: ['node'], nodeKinds: null,
            layerTypes: ['page', 'template', 'organism', 'molecule'], figmaOrigin: false,
            value: v.undecided(), // 形は未定
        }),
    ],
    // やること・やらないことの 2 つの TODO リストで記録する
    record: {
        component: {
            places: ['page', 'template', 'organism', 'molecule'],
            label: '下位オブジェクトの必要性と組み合わせ',
            fields: [{ key: 'todo', label: 'やること', kind: 'list' }, { key: 'notTodo', label: 'やらないこと', kind: 'list' }],
        },
    },
})
