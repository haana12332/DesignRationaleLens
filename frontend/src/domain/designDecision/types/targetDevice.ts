import { defineAttributeType } from '../entities/AttributeType'
import { v } from '../entities/AttributeValue'
import { defineDecisionType } from '../entities/DesignDecisionType'

/**
 * #12 想定デバイスの選択判断（target_device）
 * 設計の前提となる対象デバイスを選択・決定する判断（全体を包むフレームや画面サイズに紐づく）。
 * 発生する層は「Page, Template, Layer」。Layer はどの層のレイヤーでもよいと解釈し、層の制限は付けない。
 */
export const targetDevice = defineDecisionType({
    code: 'target_device',
    order: 12,
    name: '想定デバイスの選択判断',
    definition: '設計の前提となる対象デバイスを選択・決定する判断（全体を包むフレームや画面サイズに紐づく）',
    reviewQuestions: 'なぜこのデバイスを前提にしているのか？',
    attributeTypes: [
        defineAttributeType({
            code: 'target_device', definition: '想定する対象デバイス', owners: ['node'], nodeKinds: null,
            layerTypes: null, figmaOrigin: false,
            value: v.undecided(), // 形は未定
        }),
    ],
    record: {
        component: {
            places: ['page'],
            label: '想定デバイス',
            fields: [{ key: 'comment', label: 'コメント', kind: 'text' }, { key: 'heatmap', label: 'ヒートマップ', kind: 'image' }, { key: 'definition', label: '定義', kind: 'text' }],
        },
    },
})
