import { describe, expect, it } from 'vitest'

import { DESIGN_DECISION_TYPES } from '../types'
import {
    ATTRIBUTE_TYPES,
    canAttachDecision,
    decisionTypesForAttribute,
    validateAttribute,
} from './invariants'

const textNode = { kind: 'node', nodeKind: 'text', layer: 'atom' } as const
const frameNode = { kind: 'node', nodeKind: 'frame', layer: 'organism' } as const
const link = { kind: 'link' } as const

describe('判断型と属性の一覧', () => {
    it('11 種が表の順に並ぶ（#9 はオーバレイ設計として独立したので欠番）', () => {
        expect(DESIGN_DECISION_TYPES.map((t) => t.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12])
    })

    it('対応表の属性がすべてある（class_or_token は 1 つにまとまる）', () => {
        // 「設計時の判断型と属性の対応」表の右列をそのまま並べたもの
        const table = [
            'x', 'y', 'width', 'height', 'opacity', 'fill', 'stroke', 'corner_radius', 'path', 'image_ref', 'characters',
            'font_family', 'font_size', 'font_weight', 'line_height', 'letter_spacing', 'text_align',
            'padding_top', 'padding_right', 'padding_bottom', 'padding_left',
            'order', 'gap', 'composition', 'purpose', 'class_or_token', 'visibility', 'scroll_behavior', 'responsive',
            'variant', 'input_format', 'selection_rule', 'validation_rule',
            'impact_scope', 'animation', 'initial_state', 'source_handling', 'return_state',
            'passed_values', 'target_device',
        ]
        const codes = ATTRIBUTE_TYPES.map((a) => a.code)
        expect(new Set(codes).size).toBe(codes.length)
        expect([...codes].sort()).toEqual([...table].sort())
    })

    it('class_or_token には #7 と #8 の両方が付く', () => {
        expect(decisionTypesForAttribute('class_or_token').map((t) => t.code)).toEqual(['class_or_token_purpose', 'class_or_token_reuse'])
    })
})

describe('canAttachDecision', () => {
    it('属性の attribute_type に対応する判断型だけ付けられる', () => {
        expect(canAttachDecision('static_property', 'fill')).toBe(true)
        expect(canAttachDecision('arrangement', 'fill')).toBe(false)
        expect(canAttachDecision('state_transition', 'animation')).toBe(true)
        expect(canAttachDecision('static_property', 'animation')).toBe(false)
    })
})

describe('validateAttribute', () => {
    it('表どおりの値は通る', () => {
        expect(validateAttribute({ attributeType: 'fill', owner: textNode, value: [{ color: '#262B8C', opacity: 1 }], origin: 'figma' })).toEqual([])
        expect(validateAttribute({ attributeType: 'corner_radius', owner: frameNode, value: [4, 4, 0, 0], origin: 'figma' })).toEqual([])
        expect(validateAttribute({ attributeType: 'line_height', owner: textNode, value: null, origin: 'figma' })).toEqual([])
        expect(validateAttribute({ attributeType: 'impact_scope', owner: link, value: { scope: 'others', affected_node_ids: ['2330ef93-545a-4462-a070-c60f48fe04f3'] }, origin: 'manual' })).toEqual([])
        expect(validateAttribute({ attributeType: 'initial_state', owner: link, value: 'closed', origin: 'manual' })).toEqual([])
    })

    it('値の形が違えば invalid_value', () => {
        expect(validateAttribute({ attributeType: 'opacity', owner: textNode, value: 1.5, origin: 'figma' })).toEqual(['invalid_value'])
        expect(validateAttribute({ attributeType: 'text_align', owner: textNode, value: 'justify', origin: 'figma' })).toEqual(['invalid_value'])
        expect(validateAttribute({ attributeType: 'corner_radius', owner: frameNode, value: [4, 4], origin: 'figma' })).toEqual(['invalid_value'])
    })

    it('node_kind に許されない属性は付けられない', () => {
        expect(validateAttribute({ attributeType: 'font_size', owner: frameNode, value: 14, origin: 'figma' })).toEqual(['node_kind_not_allowed'])
    })

    it('node_kind が未設定のノードは種類の検査を省く', () => {
        expect(validateAttribute({ attributeType: 'font_size', owner: { kind: 'node', nodeKind: null, layer: 'atom' }, value: 14, origin: 'figma' })).toEqual([])
    })

    it('layer_type の指定がある属性は、その層にしか付けられない', () => {
        expect(validateAttribute({ attributeType: 'variant', owner: { kind: 'node', nodeKind: 'frame', layer: 'page' }, value: 'hover', origin: 'manual' })).toEqual(['layer_not_allowed'])
    })

    it('リンクの属性はノードに、ノードの属性はリンクに付けられない', () => {
        expect(validateAttribute({ attributeType: 'initial_state', owner: frameNode, value: 'closed', origin: 'manual' })).toEqual(['owner_not_allowed'])
        expect(validateAttribute({ attributeType: 'width', owner: link, value: 10, origin: 'manual' })).toEqual(['owner_not_allowed'])
    })

    it('source = figma になれるのは Figma 由来の属性だけ', () => {
        expect(validateAttribute({ attributeType: 'purpose', owner: link, value: 'カートへ', origin: 'figma' })).toEqual(['figma_source_not_allowed'])
    })

    it('表にない attribute_type は不可', () => {
        expect(validateAttribute({ attributeType: 'shadow', owner: frameNode, value: 1, origin: 'manual' })).toEqual(['unknown_attribute_type'])
    })
})
