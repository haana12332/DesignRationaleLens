import type { LayerNode } from '@/domain/layerTree'
import type { AttributeDraft } from '../entities/Attribute'
import type { NodeKind } from '../entities/AttributeType'
import { ATTRIBUTE_TYPES, validateAttribute } from './invariants'

/*
 * Figma から書き出した SVG を解析して、層ノード（P_/T_/O_/M_/A_ の <g>、または名前の付いた図形）ごとに
 * Figma 由来の属性（x, y, width, fill, characters …）を作る。
 *
 * - ノードの種類（node_kind）は、<g> の直下にある図形から決める（detectNodeKind）
 * - 位置と大きさは文字の幅などブラウザでしか測れないので、測った bbox を外から受け取る
 * - 作った属性は validateAttribute で検査し、表に合わないものは捨てる
 */

/** SVG 内部の座標での矩形 */
export type LocalRect = { x: number; y: number; width: number; height: number }

export type FigmaAttributeInput = {
    /** 取り込んだ SVG の文字列 */
    svg: string
    /** この SVG から作った層ノード */
    nodes: readonly LayerNode[]
    /** ノード id → SVG 内部の座標での bbox（ブラウザの getBBox で測ったもの）。ないノードは位置・大きさを省く */
    bboxes: ReadonlyMap<string, LocalRect>
    /** 最上位の層ノード（P_ とは限らない）のキャンバス上の位置 */
    pageOrigin: { x: number; y: number }
}

const LAYER_ID_RE = /^(P|T|O|M|A)_[A-Za-z0-9_]+$/
const SKIP_TAGS = new Set(['defs', 'clippath', 'mask', 'lineargradient', 'radialgradient', 'style', 'title', 'desc', 'filter', 'pattern', 'symbol', 'metadata'])
const SHAPE_TAGS = new Set(['rect', 'circle', 'ellipse', 'path', 'line', 'polygon', 'polyline', 'text', 'image'])

const tagOf = (el: Element) => el.tagName.toLowerCase()
const isLayerElement = (el: Element) => LAYER_ID_RE.test(el.getAttribute('id') ?? '')
const round2 = (n: number) => Math.round(n * 100) / 100

// ----------------------------------------------------------------
// 公開 API
// ----------------------------------------------------------------

/** SVG を解析して、全ノードの Figma 由来の属性を作る */
export function extractFigmaAttributes(input: FigmaAttributeInput): AttributeDraft[] {
    const doc = parseSvg(input.svg)
    if (!doc) return []
    const svgEl = doc.documentElement

    const drafts: AttributeDraft[] = []
    for (const node of input.nodes) {
        const g = findById(doc, node.figmaId)
        if (!g) continue
        const kind = detectNodeKind(g)

        const values = new Map<string, unknown>()
        Object.entries(geometryOf(node, input, svgEl)).forEach(([k, v]) => values.set(k, v))
        values.set('opacity', parseNumber(g.getAttribute('opacity') ?? styleValue(g, 'opacity')) ?? 1)
        Object.entries(appearanceOf(g, kind)).forEach(([k, v]) => values.set(k, v))

        for (const [attributeType, value] of values) {
            const violations = validateAttribute({
                attributeType,
                owner: { kind: 'node', nodeKind: kind, layer: node.layer },
                value,
                origin: 'figma',
            })
            if (violations.length === 0) drafts.push({ layerNodeId: node.id, attributeType, value })
        }
    }
    return drafts
}

/** ノード id → ノードの種類。表示用（DB には持たない） */
export function detectNodeKinds(svg: string, nodes: readonly LayerNode[]): Map<string, NodeKind> {
    const doc = parseSvg(svg)
    const kinds = new Map<string, NodeKind>()
    if (!doc) return kinds
    for (const node of nodes) {
        const g = findById(doc, node.figmaId)
        if (g) kinds.set(node.id, detectNodeKind(g))
    }
    return kinds
}

/** Figma 由来の属性の code（表示の並び順にも使う） */
export const FIGMA_ATTRIBUTE_CODES: readonly string[] = ATTRIBUTE_TYPES.filter((a) => a.figmaOrigin).map((a) => a.code)

// ----------------------------------------------------------------
// ノードの種類
// ----------------------------------------------------------------

/**
 * 層ノードの要素が持つ図形（子の層ノードの中は除く）と、子の層ノードがあるか。
 * 層ノードは <g> のほか、図形そのもの（<rect id="A_home"> など）のこともある。
 */
function ownContents(g: Element): { shapes: Element[]; hasChildLayers: boolean } {
    if (SHAPE_TAGS.has(tagOf(g))) return { shapes: [g], hasChildLayers: false }
    const shapes: Element[] = []
    let hasChildLayers = false
    const walk = (el: Element) => {
        for (const child of Array.from(el.children)) {
            const tag = tagOf(child)
            if (SKIP_TAGS.has(tag)) continue
            if (isLayerElement(child)) {
                // 子の層ノード（<g> でも図形でも）はその層ノードのもの
                hasChildLayers = true
            } else if (tag === 'g') {
                walk(child)
            } else if (SHAPE_TAGS.has(tag)) {
                shapes.push(child)
            }
        }
    }
    walk(g)
    return { shapes, hasChildLayers }
}

/**
 * ノードの種類を決める。
 * 子の層ノードを持つ、または図形が 2 つ以上ならフレーム。図形が 1 つだけならその図形の種類。
 * Figma は四角形を <path> で書き出すことが多いので、四角形（角丸を含む）の path は rectangle とみなす。
 */
export function detectNodeKind(g: Element): NodeKind {
    const { shapes, hasChildLayers } = ownContents(g)
    if (hasChildLayers || shapes.length !== 1) return 'frame'
    const shape = shapes[0]
    switch (tagOf(shape)) {
        case 'text': return 'text'
        case 'image': return 'image'
        case 'rect': return 'rectangle'
        case 'circle':
        case 'ellipse': return 'ellipse'
        case 'path': return parseRectPath(shape.getAttribute('d') ?? '') ? 'rectangle' : 'vector'
        default: return 'vector'
    }
}

// ----------------------------------------------------------------
// 位置と大きさ
// ----------------------------------------------------------------

/** x, y は親ノードからの相対座標。最上位の層ノード（ページとは限らない）だけはキャンバス上の絶対座標 */
function geometryOf(node: LayerNode, input: FigmaAttributeInput, svgEl: Element): Record<string, number> {
    if (node.parentId === null) {
        const size = svgSize(svgEl) ?? input.bboxes.get(node.id)
        if (!size) return { x: round2(input.pageOrigin.x), y: round2(input.pageOrigin.y) }
        return { x: round2(input.pageOrigin.x), y: round2(input.pageOrigin.y), width: round2(size.width), height: round2(size.height) }
    }

    const box = input.bboxes.get(node.id)
    if (!box) return {}
    const parent = input.nodes.find((n) => n.id === node.parentId)
    // ページ直下はページの左上（SVG の原点）からの相対
    const origin = !parent || parent.parentId === null ? { x: 0, y: 0 } : input.bboxes.get(parent.id)
    const result: Record<string, number> = { width: round2(box.width), height: round2(box.height) }
    if (origin) {
        result.x = round2(box.x - origin.x)
        result.y = round2(box.y - origin.y)
    }
    return result
}

function svgSize(svgEl: Element): { width: number; height: number } | null {
    const w = parseNumber(svgEl.getAttribute('width'))
    const h = parseNumber(svgEl.getAttribute('height'))
    if (w !== null && h !== null) return { width: w, height: h }
    const vb = svgEl.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number)
    return vb && vb.length === 4 && vb.every(Number.isFinite) ? { width: vb[2], height: vb[3] } : null
}

// ----------------------------------------------------------------
// 見た目（塗り・線・角丸・文字・形・画像）
// ----------------------------------------------------------------

type Paint = { color: string; opacity: number }

function appearanceOf(g: Element, kind: NodeKind): Record<string, unknown> {
    const { shapes } = ownContents(g)
    const shape = shapes[0]

    switch (kind) {
        case 'frame': {
            // フレームの塗り・線・角丸は、先頭にある背景の四角形から取る
            const bg = backgroundOf(g)
            return {
                fill: bg ? fillOf(bg) : [],
                stroke: bg ? strokeOf(bg) : [],
                corner_radius: bg ? cornerRadiusOf(bg) : 0,
            }
        }
        case 'rectangle':
            return { fill: fillOf(shape), stroke: strokeOf(shape), corner_radius: cornerRadiusOf(shape) }
        case 'ellipse':
            return { fill: fillOf(shape), stroke: strokeOf(shape) }
        case 'vector': {
            const d = tagOf(shape) === 'path' ? shape.getAttribute('d') : null
            return { fill: fillOf(shape), stroke: strokeOf(shape), ...(d ? { path: d } : {}) }
        }
        case 'text':
            return textAttributesOf(shape)
        case 'image':
            return { image_ref: imageRefOf(shape) }
    }
}

/** <g> の最初の子要素が四角形なら、それをフレームの背景とみなす */
function backgroundOf(g: Element): Element | null {
    const first = Array.from(g.children).find((c) => !SKIP_TAGS.has(tagOf(c)))
    // 先頭が子の層ノード（例: <rect id="A_home">）なら背景ではない
    if (!first || isLayerElement(first)) return null
    if (tagOf(first) === 'rect') return first
    if (tagOf(first) === 'path' && parseRectPath(first.getAttribute('d') ?? '')) return first
    return null
}

function fillOf(el: Element): Paint[] {
    // 指定がなければ SVG の既定（黒）。祖先の fill="none" も引き継ぐ
    const paint = inherited(el, 'fill') ?? 'black'
    const color = parseColor(paint)
    if (!color) return []
    const opacity = (parseNumber(inherited(el, 'fill-opacity')) ?? 1) * color.alpha
    return [{ color: color.hex, opacity: round2(opacity) }]
}

function strokeOf(el: Element): { color: string; weight: number }[] {
    const color = parseColor(inherited(el, 'stroke') ?? 'none')
    if (!color) return []
    return [{ color: color.hex, weight: parseNumber(inherited(el, 'stroke-width')) ?? 1 }]
}

function cornerRadiusOf(el: Element): number | number[] {
    let radii: number[] = [0, 0, 0, 0]
    if (tagOf(el) === 'rect') {
        const r = parseNumber(el.getAttribute('rx') ?? el.getAttribute('ry')) ?? 0
        radii = [r, r, r, r]
    } else {
        radii = parseRectPath(el.getAttribute('d') ?? '')?.radii ?? radii
    }
    return radii.every((r) => r === radii[0]) ? radii[0] : radii
}

const FONT_WEIGHT: Record<string, number> = { normal: 400, bold: 700, lighter: 300, bolder: 800 }
const TEXT_ALIGN: Record<string, 'left' | 'center' | 'right'> = { start: 'left', middle: 'center', end: 'right' }

function textAttributesOf(text: Element): Record<string, unknown> {
    const fontSize = parseNumber(inherited(text, 'font-size'))
    const weightRaw = inherited(text, 'font-weight') ?? 'normal'
    const family = inherited(text, 'font-family')
    const spacingRaw = inherited(text, 'letter-spacing') ?? '0'

    const result: Record<string, unknown> = {
        fill: fillOf(text),
        characters: charactersOf(text),
        font_weight: FONT_WEIGHT[weightRaw] ?? parseNumber(weightRaw) ?? 400,
        // SVG には行の高さが残らないので「自動」とする
        line_height: null,
        letter_spacing: round2(parseLength(spacingRaw, fontSize ?? 16)),
        text_align: TEXT_ALIGN[inherited(text, 'text-anchor') ?? 'start'] ?? 'left',
    }
    if (fontSize !== null) result.font_size = fontSize
    if (family) result.font_family = family.split(',')[0].trim().replace(/^["']|["']$/g, '')
    return result
}

/** 文字列。<tspan> の y が変わるところで改行する */
function charactersOf(text: Element): string {
    const spans = Array.from(text.querySelectorAll('tspan'))
    if (spans.length === 0) return text.textContent ?? ''
    let result = ''
    let lastY: string | null = null
    for (const span of spans) {
        const y = span.getAttribute('y')
        if (lastY !== null && y !== null && y !== lastY) result += '\n'
        result += span.textContent ?? ''
        if (y !== null) lastY = y
    }
    return result
}

/** 画像の参照。埋め込み画像（data URL）は中身が大きいので種類だけ残す */
function imageRefOf(image: Element): string {
    const href = image.getAttribute('href') ?? image.getAttribute('xlink:href') ?? ''
    const embedded = /^data:([^;,]+)/.exec(href)
    return embedded ? `embedded:${embedded[1]}` : href
}

// ----------------------------------------------------------------
// SVG の値の読み取り
// ----------------------------------------------------------------

function parseSvg(svg: string): Document | null {
    const doc = new DOMParser().parseFromString(svg.trim(), 'image/svg+xml')
    if (doc.querySelector('parsererror') || tagOf(doc.documentElement) !== 'svg') return null
    return doc
}

function findById(doc: Document, id: string): Element | null {
    // 層ノードの id は英数字と _ だけだが、念のため " と \ を逃がす
    return doc.querySelector(`[id="${id.replace(/["\\]/g, "\\$&")}"]`)
}

/** style="name: value" の値 */
function styleValue(el: Element, name: string): string | null {
    const style = el.getAttribute('style')
    if (!style) return null
    for (const decl of style.split(';')) {
        const [k, ...rest] = decl.split(':')
        if (k?.trim() === name) return rest.join(':').trim()
    }
    return null
}

/** 属性値。なければ祖先から引き継ぐ（SVG の継承と同じ） */
function inherited(el: Element, name: string): string | null {
    for (let cur: Element | null = el; cur; cur = cur.parentElement) {
        const v = styleValue(cur, name) ?? cur.getAttribute(name)
        if (v !== null && v !== 'inherit') return v
    }
    return null
}

function parseNumber(raw: string | null | undefined): number | null {
    if (raw === null || raw === undefined) return null
    const n = parseFloat(raw)
    return Number.isFinite(n) ? n : null
}

/** "0.5px" / "0.02em" / "1" を px に */
function parseLength(raw: string, fontSize: number): number {
    const n = parseFloat(raw)
    if (!Number.isFinite(n)) return 0
    return raw.trim().endsWith('em') ? n * fontSize : n
}

const NAMED_COLORS: Record<string, string> = {
    white: '#FFFFFF', black: '#000000', red: '#FF0000', green: '#008000', blue: '#0000FF',
    yellow: '#FFFF00', gray: '#808080', grey: '#808080', orange: '#FFA500', purple: '#800080',
}

const hex2 = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0').toUpperCase()

/** 色を "#RRGGBB" と不透明度に。none・グラデーション（url(...)）など塗りでないものは null */
export function parseColor(raw: string): { hex: string; alpha: number } | null {
    const s = raw.trim().toLowerCase()
    if (s === 'none' || s === 'transparent' || s.startsWith('url(')) return null
    if (NAMED_COLORS[s]) return { hex: NAMED_COLORS[s], alpha: 1 }

    const hex = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(s)?.[1]
    if (hex) {
        const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex
        const alpha = full.length === 8 ? parseInt(full.slice(6), 16) / 255 : 1
        return { hex: `#${full.slice(0, 6).toUpperCase()}`, alpha: round2(alpha) }
    }

    const rgb = /^rgba?\(([^)]+)\)$/.exec(s)?.[1]?.split(/[\s,/]+/).filter(Boolean).map(Number)
    if (rgb && rgb.length >= 3 && rgb.slice(0, 3).every(Number.isFinite)) {
        return { hex: `#${hex2(rgb[0])}${hex2(rgb[1])}${hex2(rgb[2])}`, alpha: Number.isFinite(rgb[3]) ? rgb[3] : 1 }
    }
    return null
}

// ----------------------------------------------------------------
// 四角形の path の判定
// ----------------------------------------------------------------

type Pt = { x: number; y: number }

/**
 * path が（角丸の）四角形なら、その大きさと 4 隅の角丸 [左上, 右上, 右下, 左下] を返す。
 * 水平・垂直の直線と、角を丸める 3 次ベジェ曲線（4 つまで）だけでできた閉じた形を四角形とみなす。
 */
export function parseRectPath(d: string): { width: number; height: number; radii: number[] } | null {
    const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi)
    if (!tokens || tokens.length === 0) return null

    const EPS = 0.01
    let i = 0
    let cmd = ''
    let cur: Pt = { x: 0, y: 0 }
    let start: Pt | null = null
    let closed = false
    const points: Pt[] = []
    const curves: [Pt, Pt][] = []
    const num = () => {
        const n = Number(tokens[i++])
        if (!Number.isFinite(n)) throw new Error('bad path')
        return n
    }

    try {
        while (i < tokens.length) {
            if (/[a-zA-Z]/.test(tokens[i])) cmd = tokens[i++]
            if (closed) return null // 2 つ目の図形がある
            const rel = cmd === cmd.toLowerCase()
            const base = rel ? cur : { x: 0, y: 0 }
            switch (cmd.toLowerCase()) {
                case 'm': {
                    if (start) return null
                    cur = { x: base.x + num(), y: base.y + num() }
                    start = cur
                    points.push(cur)
                    cmd = rel ? 'l' : 'L' // M の後に続く座標は直線
                    break
                }
                case 'l': {
                    const next = { x: base.x + num(), y: base.y + num() }
                    if (Math.abs(next.x - cur.x) > EPS && Math.abs(next.y - cur.y) > EPS) return null // 斜めの線
                    cur = next
                    points.push(cur)
                    break
                }
                case 'h': cur = { x: (rel ? cur.x : 0) + num(), y: cur.y }; points.push(cur); break
                case 'v': cur = { x: cur.x, y: (rel ? cur.y : 0) + num() }; points.push(cur); break
                case 'c': {
                    num(); num(); num(); num()
                    const end = { x: base.x + num(), y: base.y + num() }
                    const dx = Math.abs(end.x - cur.x)
                    const dy = Math.abs(end.y - cur.y)
                    // 角を丸める曲線は、縦横に同じだけ進む
                    if (dx < EPS || Math.abs(dx - dy) > 0.5) return null
                    curves.push([cur, end])
                    cur = end
                    points.push(cur)
                    break
                }
                case 'z':
                    closed = true
                    if (start) cur = start
                    break
                default:
                    return null
            }
        }
    } catch {
        return null
    }

    if (!start || curves.length > 4 || points.length < 4) return null
    const xs = points.map((p) => p.x)
    const ys = points.map((p) => p.y)
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
    if (maxX - minX < EPS || maxY - minY < EPS) return null
    // 頂点はすべて外周上にある
    const onEdge = (p: Pt) => [p.x - minX, maxX - p.x, p.y - minY, maxY - p.y].some((v) => Math.abs(v) < 0.5)
    if (!points.every(onEdge)) return null

    const cx = (minX + maxX) / 2
    const cy = (minY + maxY) / 2
    const radii = [0, 0, 0, 0]
    for (const [a, b] of curves) {
        const left = (a.x + b.x) / 2 < cx
        const top = (a.y + b.y) / 2 < cy
        radii[top ? (left ? 0 : 1) : left ? 3 : 2] = round2(Math.abs(b.x - a.x))
    }
    return { width: round2(maxX - minX), height: round2(maxY - minY), radii }
}
