import type { RationaleFieldValue, RationaleImage } from "@/domain/designDecision"

import { imageToDataUrl } from "./imageToDataUrl"

/**
 * 貼り付け・ドロップで渡された中の画像ファイル。
 * クリップボードのスクリーンショットは files に入らず items にだけ入ることがあるので、両方から取る（重複は除く）。
 */
export function imageFilesFrom(data: DataTransfer | null | undefined): File[] {
    if (!data) return []
    const files = new Set<File>(Array.from(data.files ?? []))
    for (const item of Array.from(data.items ?? [])) {
        if (item.kind !== "file") continue
        const file = item.getAsFile()
        if (file) files.add(file)
    }
    const seen = new Set<string>()
    return [...files].filter((f) => {
        if (!f.type.startsWith("image/")) return false
        // 同じファイルが files と items の両方に入っていることがある
        const key = `${f.name}|${f.size}|${f.type}|${f.lastModified}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
    })
}

/** payload の値から画像の一覧を取り出す（形が違うものは除く） */
export function asImages(v: RationaleFieldValue | undefined): RationaleImage[] {
    return Array.isArray(v) ? v.filter((x): x is RationaleImage => typeof x === "object" && x !== null && !!x.dataUrl) : []
}

/**
 * 貼り付けの中の画像ファイル。画像があれば既定の動作（文字の貼り付け）を止めて返す。
 * 画像がなければ null（文字の貼り付けはそのまま通す）
 */
export function pastedImageFiles(e: { clipboardData: DataTransfer | null; preventDefault: () => void }): File[] | null {
    const files = imageFilesFrom(e.clipboardData)
    if (files.length === 0) return null
    e.preventDefault()
    return files
}

/** 画像ファイルを縮小して、設計根拠に付ける形にする */
export async function filesToImages(files: readonly File[]): Promise<RationaleImage[]> {
    return Promise.all(files.map(async (file) => ({ dataUrl: await imageToDataUrl(file) })))
}
