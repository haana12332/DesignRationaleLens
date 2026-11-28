/** 縮小後の長辺の最大（px）。文書の幅（〜900px）の 2 倍弱で、高解像度の画面でも粗く見えない大きさ */
const MAX_SIDE = 1600
const QUALITY = 0.9
/** 元の画像の大きさの上限 */
const MAX_FILE_BYTES = 20 * 1024 * 1024
/** 送れる大きさの上限（バックエンドの上限 10MB に合わせる） */
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

export const ACCEPTED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const

export type PreparedImage = {
    dataUrl: string
    width: number
    height: number
}

function readAsDataUrl(file: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result as string)
        reader.onerror = () => reject(new Error("画像を読み込めませんでした"))
        reader.readAsDataURL(file)
    })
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

/** data URL をデコードしたときのおおよそのバイト数 */
const decodedBytes = (dataUrl: string) => Math.floor(((dataUrl.length - dataUrl.indexOf(",") - 1) * 3) / 4)

/**
 * 要件定義書に挿入する画像を用意する。
 * - 長辺が MAX_SIDE を超える画像は縮小する。透過がなければ JPEG、あれば WebP（使えなければ PNG）にする。
 * - 縮小しても小さくならないとき（スクリーンショットの PNG など）は元のまま使う。
 * - GIF はアニメーションが消えないよう、そのまま使う。
 */
export async function prepareDocumentImage(file: File): Promise<PreparedImage> {
    if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
        throw new Error("PNG・JPEG・WebP・GIF の画像を選んでください")
    }
    if (file.size > MAX_FILE_BYTES) throw new Error(`画像が大きすぎます（${MAX_FILE_BYTES / 1024 / 1024}MB まで）`)

    const original = await readAsDataUrl(file)
    const img = await loadImage(original)
    const width = img.naturalWidth
    const height = img.naturalHeight

    const scale = Math.min(1, MAX_SIDE / Math.max(width, height))
    let result: PreparedImage = { dataUrl: original, width, height }

    if (file.type !== "image/gif") {
        const canvas = document.createElement("canvas")
        canvas.width = Math.max(1, Math.round(width * scale))
        canvas.height = Math.max(1, Math.round(height * scale))
        const ctx = canvas.getContext("2d")
        if (ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
            let converted: string
            if (!hasTransparency(ctx, canvas.width, canvas.height)) {
                converted = canvas.toDataURL("image/jpeg", QUALITY)
            } else {
                const webp = canvas.toDataURL("image/webp", QUALITY)
                converted = webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/png")
            }
            // 縮小したとき、または変換して小さくなったときだけ置き換える
            if (scale < 1 || converted.length < original.length) {
                result = { dataUrl: converted, width: canvas.width, height: canvas.height }
            }
        }
    }

    if (decodedBytes(result.dataUrl) > MAX_UPLOAD_BYTES) {
        throw new Error(`画像が大きすぎます（変換後 ${MAX_UPLOAD_BYTES / 1024 / 1024}MB まで）`)
    }
    return result
}
