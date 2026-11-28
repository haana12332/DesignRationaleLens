import { describe, expect, test } from 'vitest'

import { layerDisplayName, layerIconOf } from './layerDisplay'

describe('layerDisplayName', () => {
    test('Atomic Design の接頭辞を取り除く', () => {
        expect(layerDisplayName('P_ProductDetail')).toBe('ProductDetail')
        expect(layerDisplayName('T_DetailLayout')).toBe('DetailLayout')
        expect(layerDisplayName('O_Header')).toBe('Header')
        expect(layerDisplayName('M_NavBar')).toBe('NavBar')
        expect(layerDisplayName('A_cart_icon')).toBe('cart_icon')
    })

    test('先頭の接頭辞だけを取り除く', () => {
        expect(layerDisplayName('O_M_card')).toBe('M_card')
        expect(layerDisplayName('M_essential_note')).toBe('essential_note')
    })

    test('接頭辞でないものはそのまま', () => {
        expect(layerDisplayName('Header_Bg')).toBe('Header_Bg')
        expect(layerDisplayName('X_Header')).toBe('X_Header')
        expect(layerDisplayName('o_header')).toBe('o_header')
        expect(layerDisplayName('Product')).toBe('Product')
    })

    test('接頭辞だけのときは元の名前を残す', () => {
        expect(layerDisplayName('O_')).toBe('O_')
    })
})

describe('layerIconOf', () => {
    test('要素名に image を含むときは、層や種類によらず画像', () => {
        expect(layerIconOf('atom', 'vector', 'A_ProductImage')).toBe('image')
        expect(layerIconOf('atom', 'text', 'A_image_caption')).toBe('image')
        expect(layerIconOf('organism', null, 'O_IMAGE_Gallery')).toBe('image')
        expect(layerIconOf('page', undefined, 'P_HeroImage')).toBe('image')
    })

    test('image を含まない名前は通常どおり', () => {
        expect(layerIconOf('atom', 'text', 'A_Title')).toBe('text')
        expect(layerIconOf('organism', null, 'O_Header')).toBe('frame')
        expect(layerIconOf('atom', 'rectangle', 'A_img')).toBe('vector')
    })

    test('ページ・テンプレート・有機体・分子はフレーム', () => {
        for (const layer of ['page', 'template', 'organism', 'molecule'] as const) {
            expect(layerIconOf(layer, 'text')).toBe('frame')
            expect(layerIconOf(layer)).toBe('frame')
        }
    })

    test('原子はテキスト・画像・それ以外（ベクター）に分ける', () => {
        expect(layerIconOf('atom', 'text')).toBe('text')
        expect(layerIconOf('atom', 'image')).toBe('image')
        expect(layerIconOf('atom', 'vector')).toBe('vector')
        expect(layerIconOf('atom', 'rectangle')).toBe('vector')
        expect(layerIconOf('atom', 'ellipse')).toBe('vector')
        expect(layerIconOf('atom', 'frame')).toBe('vector')
        expect(layerIconOf('atom')).toBe('vector')
    })
})
