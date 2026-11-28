import { imagesToShrink, replaceEmbeddedImages } from "@/domain/guiElement"

/** 縮小後の長辺の最大（px）。画面は幅 400px 前後なので、拡大しても粗く見えない大きさ */
const MAX_SIDE = 1280
const QUALITY = 0.85

export type ShrinkResult = {
    svg: string
    /** 縮小した画像の数 */
    shrunk: number
    beforeChars: number
    afterChars: number
}

function loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image()
        img.onload = () => resolve(img)
        img.onerror = () => reject(new Error("画像を読み込めませんでした"))
        img.src = src
    })
}

function hasTransparency(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
    const data = ctx.getImageData(0, 0, width, height).data
    for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return true
    return false
}

/** 1 枚を縮小する。透過がなければ JPEG、あれば WebP（使えなければ PNG） */
async function shrinkOne(dataUrl: string): Promise<string | null> {
    const img = await loadImage(dataUrl)
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement("canvas")
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
    const ctx = canvas.getContext("2d")
    if (!ctx) return null
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    if (!hasTransparency(ctx, canvas.width, canvas.height)) return canvas.toDataURL("image/jpeg", QUALITY)
    const webp = canvas.toDataURL("image/webp", QUALITY)
    return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/png")
}

/**
 * SVG に埋め込まれた大きな画像を縮小する（見た目の大きさは SVG 側の指定のままなので変わらない）。
 * Figma は画像を元の解像度で埋め込むため、そのままだと DB の保存が時間切れになる。
 * 縮小できなかった画像は元のまま残す。
 */
export async function shrinkSvgImages(svg: string): Promise<ShrinkResult> {
    const targets = imagesToShrink(svg)
    const replacements = new Map<string, string>()
    for (const { dataUrl } of targets) {
        try {
            const next = await shrinkOne(dataUrl)
            if (next && next.length < dataUrl.length) replacements.set(dataUrl, next)
        } catch (err) {
            console.warn("[shrinkSvgImages] 画像を縮小できませんでした", err)
        }
    }
    const out = replaceEmbeddedImages(svg, replacements)
    return { svg: out, shrunk: replacements.size, beforeChars: svg.length, afterChars: out.length }
}
