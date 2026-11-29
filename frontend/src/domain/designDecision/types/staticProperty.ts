import { defineAttributeType, FILLABLE, STROKABLE } from '../entities/AttributeType'
import type { ValueOf } from '../entities/AttributeValue'
import { v } from '../entities/AttributeValue'
import { defineDecisionType } from '../entities/DesignDecisionType'

/**
 * #4 静的プロパティの調整判断（static_property）
 * 寸法・座標・余白・色・タイポグラフィーなど、オブジェクトの静的な見た目を決める判断。
 * 出典: スプレッドシート「[重要]設計時の判断型一覧」。
 * 一覧表では、ページ（画面サイズ＝想定デバイス）〜原子で起きる。各状態のプロパティ調整もこれ。
 * padding・target_device 以外は Figma 由来の属性。
 * 以前の判断型「想定デバイスの選択判断」（target_device）は、ページのプロパティ「想定デバイス」になった（migrations/027）。
 */

// ---- 値の形（変えるときはここを書き換える） ----
const position = v.number()
const size = v.number({ min: 0 })
const opacity = v.number({ min: 0, max: 1, describe: 'number（0〜1）' })
const fill = v.array(v.object({ color: v.hexColor(), opacity: v.number({ min: 0, max: 1 }) }))
const stroke = v.array(v.object({ color: v.hexColor(), weight: v.number({ min: 0 }) }))
const cornerRadius = v.union(v.number({ min: 0 }), v.array(v.number({ min: 0 }), { length: 4 }))
const fontWeight = v.number({ min: 100, max: 900, describe: 'number（100〜900）' })
const textAlign = v.oneOf(['left', 'center', 'right'] as const)
const padding = v.nullable(v.number({ min: 0 }))
const PADDING_SIDES = [['padding_top', '上'], ['padding_right', '右'], ['padding_bottom', '下'], ['padding_left', '左']] as const

export type PositionValue = ValueOf<typeof position>
export type SizeValue = ValueOf<typeof size>
export type FillValue = ValueOf<typeof fill>
export type StrokeValue = ValueOf<typeof stroke>
/** 4 隅が同じなら数値、違えば [tl, tr, br, bl] */
export type CornerRadiusValue = ValueOf<typeof cornerRadius>
export type TextAlignValue = ValueOf<typeof textAlign>

const figmaNode = { owners: ['node'], layerTypes: null, figmaOrigin: true } as const

export const staticProperty = defineDecisionType({
    code: 'static_property',
    order: 4,
    name: '静的プロパティの調整判断',
    englishName: 'staticPropertyDetermineType',
    // 以前の「想定デバイスの選択判断」の操作ログも、ここ（ページの想定デバイス）に取り込む
    logAliases: ['targetDeviceDetermineType'],
    // 属性の設計根拠の見出しはプロパティ名から作る（例: サイズの調整）
    propertyHeading: true,
    definition: '寸法・座標・余白・色・タイポグラフィーなど、オブジェクトの静的な見た目を決める判断',
    reviewQuestions: '寸法・座標・余白・塗・線・タイポグラフィーの調整理由は？ なぜこのデバイスを前提にしているのか？',
    attributeTypes: [
        defineAttributeType({ ...figmaNode, code: 'x', definition: '親からの相対 x 座標（px）。ページはキャンバス上の絶対座標', nodeKinds: null, value: position }),
        defineAttributeType({ ...figmaNode, code: 'y', definition: '親からの相対 y 座標（px）。ページはキャンバス上の絶対座標', nodeKinds: null, value: position }),
        defineAttributeType({ ...figmaNode, code: 'width', definition: '幅（px）', nodeKinds: null, value: size }),
        defineAttributeType({ ...figmaNode, code: 'height', definition: '高さ（px）', nodeKinds: null, value: size }),
        defineAttributeType({ ...figmaNode, code: 'opacity', definition: '不透明度', nodeKinds: null, value: opacity }),
        defineAttributeType({ ...figmaNode, code: 'fill', definition: '塗り。複数を重ねられる（text は文字色）', nodeKinds: FILLABLE, value: fill }),
        defineAttributeType({ ...figmaNode, code: 'stroke', definition: '線', nodeKinds: STROKABLE, value: stroke }),
        defineAttributeType({ ...figmaNode, code: 'corner_radius', definition: '角丸。4隅が同じなら数値、違えば配列', nodeKinds: ['frame', 'rectangle'], value: cornerRadius }),
        defineAttributeType({ ...figmaNode, code: 'path', definition: '図形の形（SVG の d）', nodeKinds: ['vector'], value: v.string() }),
        defineAttributeType({ ...figmaNode, code: 'image_ref', definition: '画像の参照（保存先のパス）', nodeKinds: ['image'], value: v.string() }),
        defineAttributeType({ ...figmaNode, code: 'characters', definition: '文字列', nodeKinds: ['text'], value: v.string() }),
        defineAttributeType({ ...figmaNode, code: 'font_family', definition: 'フォント', nodeKinds: ['text'], value: v.string() }),
        defineAttributeType({ ...figmaNode, code: 'font_size', definition: '文字サイズ（px）', nodeKinds: ['text'], value: v.number({ min: 0 }) }),
        defineAttributeType({ ...figmaNode, code: 'font_weight', definition: '文字の太さ', nodeKinds: ['text'], value: fontWeight }),
        defineAttributeType({ ...figmaNode, code: 'line_height', definition: '行の高さ（px）。自動なら null', nodeKinds: ['text'], value: v.nullable(v.number({ min: 0 })) }),
        defineAttributeType({ ...figmaNode, code: 'letter_spacing', definition: '文字間隔（px）', nodeKinds: ['text'], value: v.number() }),
        defineAttributeType({ ...figmaNode, code: 'text_align', definition: '揃え', nodeKinds: ['text'], value: textAlign }),
        // 研究者が入力する属性。内側の余白は上下左右で別々の値を取れるので、方向ごとに分ける（設計根拠は調整した方向に付ける）
        ...PADDING_SIDES.map(([code, side]) =>
            defineAttributeType({
                code, definition: `内側の余白（${side}、px）。未定なら null`, owners: ['node'], nodeKinds: null,
                layerTypes: ['template', 'organism', 'molecule', 'atom'], figmaOrigin: false, value: padding,
            }),
        ),
        // ページの画面サイズ（想定デバイス）。研究者が入力する
        defineAttributeType({
            code: 'target_device', definition: '想定する対象デバイス（画面サイズ）', owners: ['node'], nodeKinds: null,
            layerTypes: ['page'], figmaOrigin: false,
            value: v.undecided(), // 形は未定
        }),
    ],
    // 属性（右）に記録する。どの属性かは「プロパティ」として選ぶ
    record: {
        attribute: { places: ['page', 'template', 'organism', 'molecule', 'atom'], label: '静的プロパティ', fields: [{ key: 'comment', label: 'コメント', kind: 'text' }] },
    },
})
