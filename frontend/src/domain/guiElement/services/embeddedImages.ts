/**
 * SVG に埋め込まれたラスター画像（data URL）を扱う。
 * Figma の書き出しは画像を元の解像度のまま base64 で埋め込むため、SVG が数十 MB になり DB に保存できないことがある。
 * ここでは文字列の検索と置き換えだけを行い、縮小（canvas）は呼び出し側に任せる。
 */

export type EmbeddedImage = {
    /** data URL 全体（data:image/...;base64,...） */
    dataUrl: string
    mimeType: string
}

/** 縮小する価値がある大きさ（data URL の文字数）。これより小さい画像はそのまま残す */
export const SHRINK_THRESHOLD_CHARS = 300_000

const DATA_URL = /data:(image\/(?:png|jpeg|jpg|webp|gif));base64,[A-Za-z0-9+/=\s]+/g

/** SVG に埋め込まれた画像（同じものは 1 つにまとめる） */
export function findEmbeddedImages(svg: string): EmbeddedImage[] {
    const seen = new Map<string, EmbeddedImage>()
    for (const m of svg.matchAll(DATA_URL)) {
        if (!seen.has(m[0])) seen.set(m[0], { dataUrl: m[0], mimeType: m[1] })
    }
    return [...seen.values()]
}

/** 縮小の対象（大きい画像だけ） */
export function imagesToShrink(svg: string, threshold = SHRINK_THRESHOLD_CHARS): EmbeddedImage[] {
    return findEmbeddedImages(svg).filter((img) => img.dataUrl.length > threshold)
}

/** 画像の data URL を置き換える。置き換え後のほうが大きいものは元のまま */
export function replaceEmbeddedImages(svg: string, replacements: ReadonlyMap<string, string>): string {
    if (replacements.size === 0) return svg
    return svg.replace(DATA_URL, (url) => {
        const next = replacements.get(url)
        return next !== undefined && next.length < url.length ? next : url
    })
}
