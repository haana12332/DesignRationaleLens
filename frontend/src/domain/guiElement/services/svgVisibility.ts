/**
 * SVG の一部のレイヤーだけを隠す・見せる（プレビューの固定レイヤー用）。
 * レイヤーは id 属性（Figma のレイヤー名）で指定する。SVG として読めないときは元の文字列を返す。
 */

function parse(svg: string): Document | null {
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
    return doc.querySelector('parsererror') ? null : doc
}

function elementsById(doc: Document, ids: ReadonlySet<string>): Element[] {
    return Array.from(doc.querySelectorAll('[id]')).filter((el) => ids.has(el.getAttribute('id') ?? ''))
}

/**
 * ルートを visibility="hidden" にすると、<defs> の中のパターン（画像の塗り）・グラデーションも隠れてしまう。
 * <defs> はそれ自体は描かれないので、見えるように戻しておく。
 */
function keepDefsVisible(doc: Document): void {
    for (const defs of Array.from(doc.getElementsByTagName('defs'))) defs.setAttribute('visibility', 'visible')
}

/** 指定したレイヤーを消した SVG（スクロールする本体。固定レイヤーは別に重ねるので二重に出さない） */
export function hideSvgLayers(svg: string, ids: readonly string[]): string {
    if (ids.length === 0) return svg
    const doc = parse(svg)
    if (!doc) return svg
    for (const el of elementsById(doc, new Set(ids))) el.setAttribute('display', 'none')
    return new XMLSerializer().serializeToString(doc)
}

/**
 * 指定したレイヤーだけを描く SVG（位置はページのまま）。
 * visibility は子が上書きできるので、ルートを hidden にして対象だけ visible にする。
 */
export function isolateSvgLayer(svg: string, id: string): string {
    const doc = parse(svg)
    if (!doc) return svg
    const [target] = elementsById(doc, new Set([id]))
    if (!target) return svg
    doc.documentElement.setAttribute('visibility', 'hidden')
    target.setAttribute('visibility', 'visible')
    keepDefsVisible(doc)
    return new XMLSerializer().serializeToString(doc)
}

type Rect = { x: number; y: number; width: number; height: number }

/** transform="translate(x y)" の移動量（ほかの変形は扱わない） */
function translateOf(el: Element): { x: number; y: number } {
    const m = /translate\(\s*(-?[\d.]+)[\s,]+(-?[\d.]+)?\s*\)/.exec(el.getAttribute('transform') ?? '')
    return m ? { x: Number(m[1]), y: Number(m[2] ?? 0) } : { x: 0, y: 0 }
}

/**
 * レイヤーのクリップの枠（ページ座標）。Figma で「コンテンツを切り抜く」にしたフレームは
 * clip-path="url(#…)" の中の rect になる。クリップがなければ null。
 */
export function clipRectOf(svg: string, id: string): Rect | null {
    const doc = parse(svg)
    if (!doc) return null
    const [target] = elementsById(doc, new Set([id]))
    const ref = /url\(\s*#([^)\s]+)\s*\)/.exec(target?.getAttribute('clip-path') ?? '')
    if (!ref) return null
    const clip = elementsById(doc, new Set([ref[1]]))[0]
    const rect = clip?.querySelector('rect')
    if (!rect) return null
    const t = translateOf(rect)
    const num = (name: string) => Number(rect.getAttribute(name) ?? 0)
    return { x: num('x') + t.x, y: num('y') + t.y, width: num('width'), height: num('height') }
}

/**
 * レイヤーの中身だけを、rect（ページ座標）の範囲で切り出した SVG。
 * スクロールするコンポーネント用なので、クリップを外して、はみ出していた部分も描く。
 * hiddenIds（中の固定レイヤーなど、別に重ねるもの）は消す。
 */
export function layerContentSvg(svg: string, id: string, rect: Rect, hiddenIds: readonly string[] = []): string {
    const doc = parse(svg)
    if (!doc) return svg
    const [target] = elementsById(doc, new Set([id]))
    if (!target) return svg
    const root = doc.documentElement
    root.setAttribute('visibility', 'hidden')
    target.setAttribute('visibility', 'visible')
    keepDefsVisible(doc)
    target.removeAttribute('clip-path')
    for (const el of elementsById(doc, new Set(hiddenIds))) el.setAttribute('display', 'none')
    root.setAttribute('width', String(rect.width))
    root.setAttribute('height', String(rect.height))
    root.setAttribute('viewBox', `${rect.x} ${rect.y} ${rect.width} ${rect.height}`)
    return new XMLSerializer().serializeToString(doc)
}
