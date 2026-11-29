import { defineAttributeType } from '../entities/AttributeType'
import { v } from '../entities/AttributeValue'
import { defineDecisionType } from '../entities/DesignDecisionType'

/**
 * #3 トークン・クラスの設計判断（token_class_design）
 * 既存のクラスやデザイントークンを、その目的のまま流用するか、新しく作るかを決める判断。
 * 出典: スプレッドシート「[重要]設計時の判断型一覧」。以前のクラスの採用判断（class_adoption）と
 * デザイントークンの採用判断（design_token_adoption）を 1 つにまとめた（migrations/027）。
 * 一覧表では、テンプレート・有機体・分子のクラス、原子のデザイントークンで「命名」「既存の使用」のときに起きる。
 */

/** 使っているクラス・デザイントークン。属性の code は以前のまま（DB の既存の行を保つため） */
export const classOrTokenAttribute = defineAttributeType({
    code: 'class_or_token', definition: '使っているクラス・デザイントークン', owners: ['node'], nodeKinds: null,
    layerTypes: null, figmaOrigin: false,
    value: v.undecided(), // 形は未定
})

const PLACES = ['template', 'organism', 'molecule', 'atom'] as const

/** 画像・定義・採用理由の 3 つ（この順）。採用理由に、新しく作った理由・流用した理由のどちらも書く */
const fields = [
    { key: 'images', label: '画像', kind: 'images' },
    { key: 'definition', label: '定義', kind: 'text' },
    { key: 'comment', label: '採用理由', kind: 'text', main: true },
] as const

export const tokenClassDesign = defineDecisionType({
    code: 'token_class_design',
    order: 3,
    name: 'トークン・クラスの設計判断',
    englishName: 'tokenClassDesignDetermineType',
    logAliases: [
        'classOrTokenPurposeDetermineType',
        'classOrTokenReuseDetermineType',
        'classAdoptionDetermineType',
        'designTokenAdoptionDetermineType',
    ],
    definition: '既存のクラスやデザイントークンを、その目的のまま流用するか、新しく作るかを決める判断',
    reviewQuestions: 'このクラス（デザイントークン）の作成理由は？ 採用理由は？',
    attributeTypes: [classOrTokenAttribute],
    // クラスはコンポーネント（左）、デザイントークンは属性（右）に記録する
    record: {
        component: { places: PLACES, label: 'クラスの設計判断', fields },
        attribute: { places: PLACES, label: 'デザイントークンの設計判断', fields },
    },
})
