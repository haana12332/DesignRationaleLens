/** 縮小後の長辺の最大（px）。小さなキャンバスで拡大して細部を見られるよう、大きめにしておく */
const MAX_SIDE = 2048
/** 元の画像の大きさの上限 */
const MAX_FILE_BYTES = 15 * 1024 * 1024

/**
 * 画像ファイルを縮小して JPEG の data URL にする（DB にそのまま保存するため小さくする）。
 * 画像でない・大きすぎるときはエラーにする。
 */
export async function imageToDataUrl(file: File): Promise<string> {
    if (!file.type.startsWith("image/")) throw new Error("画像ファイルを選んでください")
    if (file.size > MAX_FILE_BYTES) throw new Error("画像が大きすぎます（15MB まで）")

    const url = URL.createObjectURL(file)
    try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image()
            el.onload = () => resolve(el)
            el.onerror = () => reject(new Error("画像を読み込めませんでした"))
            el.src = url
        })
        const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
        const canvas = document.createElement("canvas")
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
        const ctx = canvas.getContext("2d")
        if (!ctx) throw new Error("画像を変換できませんでした")
        // 透過部分が黒くならないよう白で塗ってから描く
        ctx.fillStyle = "#ffffff"
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        return canvas.toDataURL("image/jpeg", 0.85)
    } finally {
        URL.revokeObjectURL(url)
    }
}
