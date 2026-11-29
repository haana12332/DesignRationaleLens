import { defineAttributeType } from '../entities/AttributeType'
import { v } from '../entities/AttributeValue'
import { defineDecisionType } from '../entities/DesignDecisionType'

/**
 * #1 オブジェクトの作成（object_creation）
 * オブジェクトや状態遷移リンクを作る理由を決める判断。
 * 出典: スプレッドシート「[重要]設計時の判断型一覧」。以前の「オブジェクトの目的の明示」（object_purpose）を置き換えた（migrations/027）。
 * 一覧表では、ページ・テンプレート・有機体・分子・原子の命名と、状態遷移リンクの作成で起きる。
 */
export const objectCreation = defineDecisionType({
    code: 'object_creation',
    order: 1,
    name: 'オブジェクトの作成',
    englishName: 'objectCreationDetermineType',
    logAliases: ['objectPurposeDetermineType'],
    definition: 'オブジェクトや状態遷移リンクを作る理由を決める判断',
    reviewQuestions: 'このオブジェクト（状態遷移リンク）の作成理由は？',
    attributeTypes: [
        defineAttributeType({
            code: 'purpose', definition: 'オブジェクト・リンクを作った理由（目的）', owners: ['node', 'link'], nodeKinds: null,
            layerTypes: null, figmaOrigin: false, value: v.string(),
        }),
    ],
    // コンポーネント（全層）と状態遷移リンクに記録する。左コンテナでは上の「作成理由」に出す
    record: {
        component: { places: ['page', 'template', 'organism', 'molecule', 'atom'], label: 'オブジェクトの作成', fields: [{ key: 'comment', label: '作成理由', kind: 'text' }] },
        link: { places: ['link'], label: 'リンクの作成', fields: [{ key: 'comment', label: '作成理由（ユーザーが何をすると想定したか）', kind: 'text' }] },
    },
})
