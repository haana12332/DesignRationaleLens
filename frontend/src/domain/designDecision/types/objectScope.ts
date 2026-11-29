import { defineAttributeType } from '../entities/AttributeType'
import { v } from '../entities/AttributeValue'
import { defineDecisionType } from '../entities/DesignDecisionType'

/**
 * #2 オブジェクトの担当範囲（object_scope）
 * オブジェクトがやること・やらないことと、その範囲にした理由を決める判断。
 * 出典: スプレッドシート「[重要]設計時の判断型一覧」。以前の「各下位オブジェクトの必要性と組み合わせ採用判断」
 * （child_composition）を置き換えた（migrations/027）。
 * 一覧表では、ページ・有機体・分子で「要件から必要な要素（分子・原子）を洗い出す」ときに起きる（テンプレート・原子にはない）。
 */
const PLACES = ['page', 'organism', 'molecule'] as const

export const objectScope = defineDecisionType({
    code: 'object_scope',
    order: 2,
    name: 'オブジェクトの担当範囲',
    englishName: 'objectScopeDetermineType',
    logAliases: ['childCompositionDetermineType'],
    definition: 'オブジェクトがやること・やらないことと、その範囲にした理由を決める判断',
    reviewQuestions: 'このオブジェクトの担当範囲は？ その範囲にした理由は？',
    attributeTypes: [
        defineAttributeType({
            code: 'composition', definition: 'オブジェクトの担当範囲（含む下位オブジェクト）', owners: ['node'], nodeKinds: null,
            layerTypes: [...PLACES], figmaOrigin: false,
            value: v.undecided(), // 形は未定
        }),
    ],
    // やること・やらないこと（リスト）と、その範囲にした理由
    record: {
        component: {
            places: PLACES,
            label: 'オブジェクトの担当範囲',
            fields: [
                { key: 'todo', label: 'やること', kind: 'list' },
                { key: 'notTodo', label: 'やらないこと', kind: 'list' },
                { key: 'comment', label: '担当範囲の理由', kind: 'text', main: true },
            ],
        },
    },
})
