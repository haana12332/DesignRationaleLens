import { defineAttributeType } from '../entities/AttributeType'
import { v } from '../entities/AttributeValue'
import { defineDecisionType } from '../entities/DesignDecisionType'

/**
 * #7 状態設計（state_design）
 * 状態を作る理由と、その状態が起きる条件を決める判断。
 * 出典: スプレッドシート「[重要]設計時の判断型一覧」。以前の「状態の設計判断」（state）を置き換えた（migrations/027）。
 * 一覧表では、有機体・分子・原子で「状態を作成する」「各状態のプロパティ調整」のときに起きる。
 *
 * 状態ごとのノードは状態グループ（domain/stateGroup）でまとめる。状態そのものにも、この判断型だけを付けられる。
 */
const PLACES = ['organism', 'molecule', 'atom'] as const

/** 作成理由と、その状態が起きる条件 */
const fields = [
    { key: 'comment', label: '作成理由', kind: 'text', main: true },
    { key: 'condition', label: 'その状態が起きる条件', kind: 'text' },
] as const

export const stateDesign = defineDecisionType({
    code: 'state_design',
    order: 7,
    name: '状態設計',
    englishName: 'stateDesignDetermineType',
    // 以前の名前。操作ログの版によっては複数形で書き出される
    logAliases: ['stateDetermineType', 'statesDetermineType'],
    definition: '状態を作る理由と、その状態が起きる条件を決める判断',
    reviewQuestions: 'その状態の作成理由は？ この状態はいつ現れるのか？',
    attributeTypes: [
        defineAttributeType({
            code: 'variant', definition: 'バリアント（状態）とその発生条件', owners: ['node'], nodeKinds: null,
            layerTypes: [...PLACES], figmaOrigin: false,
            value: v.undecided(), // 形は未定
        }),
    ],
    record: {
        component: { places: PLACES, label: '状態設計', fields },
        // 状態グループの 1 つの状態そのものに付ける（画像なし）
        state: { places: PLACES, label: '状態設計', fields, images: false },
    },
})
