import { describe, expect, it } from 'vitest'

import { parseLayerTree } from '@/domain/layerTree'
import type { LayerNode } from '@/domain/layerTree'

import { detectNodeKinds, extractFigmaAttributes, parseColor, parseRectPath } from './figmaAttributes'
import type { LocalRect } from './figmaAttributes'

// Figma から書き出した SVG（実データを短くしたもの）
const SVG = `<svg width="375" height="640" viewBox="0 0 375 640" fill="none" xmlns="http://www.w3.org/2000/svg">
<g id="P_Top" clip-path="url(#clip0)">
<rect width="375" height="640" fill="white"/>
<g id="T_Main">
<g id="O_Header">
<path id="Header_Bg" d="M375 0H0V64H375V0Z" fill="#1E3A5F"/>
<g id="A_Logo">
<text id="Logo_Text" fill="white" style="white-space: pre" font-family="Inter" font-size="16" font-weight="bold" letter-spacing="0em"><tspan x="16" y="36.6">生協ストア</tspan></text>
</g>
<g id="A_SearchButton" opacity="0.5">
<path id="SearchButton_Bg" d="M318 16H298C294.686 16 292 18.6863 292 22V42C292 45.3137 294.686 48 298 48H318C321.314 48 324 45.3137 324 42V22C324 18.6863 321.314 16 318 16Z" fill="#F2A623"/>
<path id="SearchButton_Icon" d="M313 31C313 34.3137 310.314 37 307 37C303.686 37 301 34.3137 301 31Z" stroke-width="2" stroke="white"/>
</g>
<g id="A_CartIcon">
<path id="CartIcon_Shape" d="M338 20H356C358.209 20 360 21.7909 360 24V40C360 42.2091 358.209 44 356 44H338C335.791 44 334 42.2091 334 40V24C334 21.7909 335.791 20 338 20Z" stroke-width="2" stroke="white"/>
</g>
<g id="A_Star">
<path id="Star_Shape" d="M10 0L13 7L20 7L14 12L16 20L10 15L4 20L6 12L0 7L7 7Z" fill="#FFCC00" fill-opacity="0.5"/>
</g>
</g>
</g>
</g>
<defs><clipPath id="clip0"><rect width="375" height="640" fill="white"/></clipPath></defs>
</svg>`

function setup() {
    const result = parseLayerTree(SVG, 'artifact-1')
    if (!result.ok) throw new Error('parse failed')
    const byId = (figmaId: string) => result.nodes.find((n) => n.figmaId === figmaId) as LayerNode
    const bboxes = new Map<string, LocalRect>([
        [byId('T_Main').id, { x: 0, y: 0, width: 375, height: 640 }],
        [byId('O_Header').id, { x: 0, y: 0, width: 375, height: 64 }],
        [byId('A_Logo').id, { x: 16, y: 24, width: 80, height: 16 }],
        [byId('A_SearchButton').id, { x: 292, y: 16, width: 32, height: 32 }],
        [byId('A_CartIcon').id, { x: 333, y: 19, width: 28, height: 26 }],
    ])
    const drafts = extractFigmaAttributes({ svg: SVG, nodes: result.nodes, bboxes, pageOrigin: { x: 1000, y: 200 } })
    const attrs = (figmaId: string) =>
        Object.fromEntries(drafts.filter((d) => d.layerNodeId === byId(figmaId).id).map((d) => [d.attributeType, d.value]))
    return { nodes: result.nodes, byId, attrs }
}

describe('detectNodeKinds', () => {
    it('子の層ノードや複数の図形を持てばフレーム、図形 1 つならその種類', () => {
        const { nodes, byId } = setup()
        const kinds = detectNodeKinds(SVG, nodes)
        expect(kinds.get(byId('P_Top').id)).toBe('frame')
        expect(kinds.get(byId('O_Header').id)).toBe('frame')
        expect(kinds.get(byId('A_Logo').id)).toBe('text')
        expect(kinds.get(byId('A_SearchButton').id)).toBe('frame')
        expect(kinds.get(byId('A_CartIcon').id)).toBe('rectangle') // 角丸四角形の path
        expect(kinds.get(byId('A_Star').id)).toBe('vector')
    })
})

describe('extractFigmaAttributes', () => {
    it('ページはキャンバス上の絶対座標と SVG の大きさ、背景の塗り', () => {
        expect(setup().attrs('P_Top')).toEqual({
            x: 1000, y: 200, width: 375, height: 640, opacity: 1,
            fill: [{ color: '#FFFFFF', opacity: 1 }], stroke: [], corner_radius: 0,
        })
    })

    it('フレームは親からの相対座標と、背景の path から塗り・角丸を取る', () => {
        const { attrs } = setup()
        expect(attrs('O_Header')).toMatchObject({ x: 0, y: 0, width: 375, height: 64, fill: [{ color: '#1E3A5F', opacity: 1 }], corner_radius: 0 })
        expect(attrs('A_SearchButton')).toMatchObject({
            x: 292, y: 16, width: 32, height: 32, opacity: 0.5,
            fill: [{ color: '#F2A623', opacity: 1 }], stroke: [], corner_radius: 6,
        })
    })

    it('テキストは文字列・フォント・文字色', () => {
        expect(setup().attrs('A_Logo')).toEqual({
            x: 16, y: 24, width: 80, height: 16, opacity: 1,
            fill: [{ color: '#FFFFFF', opacity: 1 }],
            characters: '生協ストア', font_family: 'Inter', font_size: 16, font_weight: 700,
            line_height: null, letter_spacing: 0, text_align: 'left',
        })
    })

    it('四角形は線と角丸、ベクターは形（d）。祖先の fill="none" を引き継ぐ', () => {
        const { attrs } = setup()
        expect(attrs('A_CartIcon')).toMatchObject({ fill: [], stroke: [{ color: '#FFFFFF', weight: 2 }], corner_radius: 4 })
        const star = attrs('A_Star')
        expect(star.fill).toEqual([{ color: '#FFCC00', opacity: 0.5 }])
        expect(star.path).toMatch(/^M10 0L13 7/)
        // bbox を測れていないノードは位置・大きさを省く
        expect(star).not.toHaveProperty('width')
    })

    it('種類に合わない属性は作らない', () => {
        const { attrs } = setup()
        expect(attrs('A_Logo')).not.toHaveProperty('corner_radius')
        expect(attrs('O_Header')).not.toHaveProperty('characters')
        expect(attrs('A_CartIcon')).not.toHaveProperty('path')
    })
})

describe('parseColor', () => {
    it('16 進・名前・rgb を #RRGGBB に。塗りでないものは null', () => {
        expect(parseColor('#abc')).toEqual({ hex: '#AABBCC', alpha: 1 })
        expect(parseColor('#26282B80')).toEqual({ hex: '#26282B', alpha: 0.5 })
        expect(parseColor('white')).toEqual({ hex: '#FFFFFF', alpha: 1 })
        expect(parseColor('rgb(255, 0, 0)')).toEqual({ hex: '#FF0000', alpha: 1 })
        expect(parseColor('none')).toBeNull()
        expect(parseColor('url(#paint0)')).toBeNull()
    })
})

describe('parseRectPath', () => {
    it('角丸の四角形は 4 隅の半径、四角形でなければ null', () => {
        expect(parseRectPath('M375 0H0V64H375V0Z')).toEqual({ width: 375, height: 64, radii: [0, 0, 0, 0] })
        // 上だけ角丸（左上・右上 8）
        expect(parseRectPath('M8 0H92C96.4 0 100 3.6 100 8V50H0V8C0 3.6 3.6 0 8 0Z')?.radii).toEqual([8, 8, 0, 0])
        expect(parseRectPath('M10 0L13 7L20 7Z')).toBeNull()
    })
})

describe('最上位が P_ 以外の SVG（例: O_body）', () => {
    const svg = `<svg width="309" height="340" viewBox="0 0 309 340" fill="none" xmlns="http://www.w3.org/2000/svg">
<g id="O_body">
<rect width="309" height="340" fill="white"/>
<rect id="A_home" x="38" y="123" width="207" height="93" fill="#D9D9D9"/>
</g>
</svg>`

    it('図形そのものの原子は四角形として、最上位の有機体はキャンバス上の位置で属性を作る', () => {
        const result = parseLayerTree(svg, 'artifact-2')
        if (!result.ok) throw new Error('parse failed')
        const body = result.nodes.find((n) => n.figmaId === 'O_body')!
        const home = result.nodes.find((n) => n.figmaId === 'A_home')!
        expect(detectNodeKinds(svg, result.nodes).get(home.id)).toBe('rectangle')
        expect(detectNodeKinds(svg, result.nodes).get(body.id)).toBe('frame')

        const bboxes = new Map<string, LocalRect>([
            [body.id, { x: 0, y: 0, width: 309, height: 340 }],
            [home.id, { x: 38, y: 123, width: 207, height: 93 }],
        ])
        const drafts = extractFigmaAttributes({ svg, nodes: result.nodes, bboxes, pageOrigin: { x: 500, y: 20 } })
        const of = (node: LayerNode) => Object.fromEntries(drafts.filter((d) => d.layerNodeId === node.id).map((d) => [d.attributeType, d.value]))
        expect(of(body)).toMatchObject({ x: 500, y: 20, width: 309, height: 340, fill: [{ color: '#FFFFFF', opacity: 1 }] })
        expect(of(home)).toMatchObject({ x: 38, y: 123, width: 207, height: 93, fill: [{ color: '#D9D9D9', opacity: 1 }], corner_radius: 0 })
    })
})
