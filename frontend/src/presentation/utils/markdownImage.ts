/** Markdown の画像の代替テキストに使えない文字を取り除く */
export function imageAltText(fileName: string): string {
    const base = fileName.replace(/\.[A-Za-z0-9]+$/, "")
    const cleaned = base.replace(/[[\]\\\r\n]/g, " ").replace(/\s+/g, " ").trim()
    return cleaned || "画像"
}

/** 画像の Markdown（![代替テキスト](URL)） */
export function imageMarkdown(alt: string, url: string): string {
    return `![${imageAltText(alt)}](${url})`
}

/**
 * text の start〜end を snippet で置き換える。snippet は前後の行から独立した段落になるよう改行を足す。
 * 戻り値の cursor は、挿入した snippet の直後の位置。
 */
export function insertBlock(text: string, start: number, end: number, snippet: string): { text: string; cursor: number } {
    const before = text.slice(0, start)
    const after = text.slice(end)
    const lead = before === "" || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n"
    const trail = after === "" || after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n"
    const inserted = lead + snippet + trail
    return { text: before + inserted + after, cursor: before.length + lead.length + snippet.length }
}

/** アップロード中に仮に入れておく文字列（完了したら imageMarkdown に置き換える） */
export function uploadingPlaceholder(n: number, fileName: string): string {
    return `![アップロード中… ${imageAltText(fileName)} #${n}]()`
}
