import { describe, expect, it } from 'vitest'

import { clipRectOf, hideSvgLayers, isolateSvgLayer, layerContentSvg } from './svgVisibility'

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 300">
<g id="P_home">
<rect width="100" height="300" fill="#F9F9F9"/>
<g id="O_body"><rect id="A_card" width="100" height="200"/></g>
<g id="O_application_footer"><rect id="A_tab" y="260" width="100" height="40"/></g>
</g>
</svg>`

const parse = (s: string) => new DOMParser().parseFromString(s, 'image/svg+xml')

describe('固定レイヤーの表示', () => {
    it('スクロールする本体からは固定レイヤーを消す（ほかは残す）', () => {
        const doc = parse(hideSvgLayers(svg, ['O_application_footer']))
        expect(doc.getElementById('O_application_footer')?.getAttribute('display')).toBe('none')
        expect(doc.getElementById('O_body')?.hasAttribute('display')).toBe(false)
    })

    it('固定レイヤー用の SVG は、そのレイヤーだけを見せる', () => {
        const doc = parse(isolateSvgLayer(svg, 'O_application_footer'))
        expect(doc.documentElement.getAttribute('visibility')).toBe('hidden')
        expect(doc.getElementById('O_application_footer')?.getAttribute('visibility')).toBe('visible')
        expect(doc.getElementById('O_body')?.hasAttribute('visibility')).toBe(false)
    })

    it('指定がない・見つからない・読めないときは元のまま', () => {
        expect(hideSvgLayers(svg, [])).toBe(svg)
        expect(isolateSvgLayer(svg, 'nothing')).toBe(svg)
        expect(hideSvgLayers('<svg', ['x'])).toBe('<svg')
    })
})

describe('スクロールするコンポーネント', () => {
    const carousel = `<svg xmlns="http://www.w3.org/2000/svg" width="402" height="800" viewBox="0 0 402 800">
<g id="P_home">
<g id="O_frame" clip-path="url(#clip0_1)"><rect id="A_big" width="900" height="300"/></g>
<g id="O_cards"><rect id="A_card" x="24" y="400" width="528" height="200"/></g>
</g>
<defs><clipPath id="clip0_1"><rect width="300" height="200" fill="white" transform="translate(10 20)"/></clipPath></defs>
</svg>`

    it('クリップの枠を読む（なければ null）', () => {
        expect(clipRectOf(carousel, 'O_frame')).toEqual({ x: 10, y: 20, width: 300, height: 200 })
        expect(clipRectOf(carousel, 'O_cards')).toBeNull()
    })

    it('中身だけを範囲で切り出し、クリップを外す', () => {
        const doc = new DOMParser().parseFromString(layerContentSvg(carousel, 'O_frame', { x: 0, y: 0, width: 900, height: 300 }), 'image/svg+xml')
        expect(doc.documentElement.getAttribute('viewBox')).toBe('0 0 900 300')
        expect(doc.documentElement.getAttribute('width')).toBe('900')
        expect(doc.getElementById('O_frame')?.hasAttribute('clip-path')).toBe(false)
        expect(doc.getElementById('O_frame')?.getAttribute('visibility')).toBe('visible')
        expect(doc.documentElement.getAttribute('visibility')).toBe('hidden')
        // 中の固定レイヤーは別に重ねるので消す
        const hidden = new DOMParser().parseFromString(
            layerContentSvg(carousel, 'O_frame', { x: 0, y: 0, width: 900, height: 300 }, ['A_big']), 'image/svg+xml')
        expect(hidden.getElementById('A_big')?.getAttribute('display')).toBe('none')
        // 画像の塗り（<defs> のパターン）は隠さない
        expect(doc.querySelector('defs')?.getAttribute('visibility')).toBe('visible')
    })
})
