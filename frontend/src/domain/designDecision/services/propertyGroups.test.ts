import { describe, expect, it } from 'vitest'

import { groupProperties, isAttributeUsed, paddingSidesText } from './propertyGroups'

describe('groupProperties', () => {
    it('x・y は位置、width・height はサイズ、文字の設定はテキストにまとめる', () => {
        expect(groupProperties(['x', 'y', 'width', 'height', 'opacity', 'fill', 'font_family', 'font_size', 'line_height'])).toEqual([
            { key: 'position', label: '位置', attributeTypes: ['x', 'y'] },
            { key: 'size', label: 'サイズ', attributeTypes: ['width', 'height'] },
            { key: 'opacity', label: null, attributeTypes: ['opacity'] },
            { key: 'fill', label: null, attributeTypes: ['fill'] },
            { key: 'typography', label: 'テキスト', attributeTypes: ['font_family', 'font_size', 'line_height'] },
        ])
    })
})

describe('paddingSidesText', () => {
    it('余白の方向を 上下 / 左右 / 上下左右 / 上・左 のように呼ぶ', () => {
        expect(paddingSidesText(['padding_top', 'padding_right', 'padding_bottom', 'padding_left'])).toBe('上下左右')
        expect(paddingSidesText(['padding_top', 'padding_bottom'])).toBe('上下')
        expect(paddingSidesText(['padding_left', 'padding_right'])).toBe('左右')
        expect(paddingSidesText(['padding_bottom'])).toBe('下')
        expect(paddingSidesText(['padding_top', 'padding_left'])).toBe('上・左')
        expect(paddingSidesText(['width'])).toBeNull()
    })

    it('余白の 4 方向は 1 つのまとまり', () => {
        expect(groupProperties(['padding_top', 'padding_bottom'])).toEqual([
            { key: 'padding', label: '余白', attributeTypes: ['padding_top', 'padding_bottom'] },
        ])
    })
})

describe('isAttributeUsed', () => {
    it('値がない・空の配列は使われていない。行の高さの null は「自動」なので使われている', () => {
        expect(isAttributeUsed('fill', [])).toBe(false)
        expect(isAttributeUsed('visibility', null)).toBe(false)
        expect(isAttributeUsed('padding_top', undefined)).toBe(false)
        expect(isAttributeUsed('line_height', null)).toBe(true)
        expect(isAttributeUsed('corner_radius', 0)).toBe(true)
        expect(isAttributeUsed('fill', [{ color: '#FFFFFF', opacity: 1 }])).toBe(true)
    })
})
