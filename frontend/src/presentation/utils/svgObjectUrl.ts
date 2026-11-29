/**
 * SVG 文字列の表示用 URL（blob URL）を、同じ文字列なら使い回す。
 *
 * - 使う側は retain / release で数を数える。0 になってもすぐには破棄せず、少し待ってから破棄する。
 *   開発中の React（StrictMode）は effect を「実行 → 片付け → 再実行」と 2 回動かすので、
 *   片付けで即座に revokeObjectURL すると、まだ表示に使っている URL が壊れる（ERR_FILE_NOT_FOUND）。
 * - 同じページの SVG（20MB を超えることがある）を、小さなキャンバスごとに複製しないためでもある。
 */

type Entry = { url: string; refs: number; timer: ReturnType<typeof setTimeout> | null }

const entries = new Map<string, Entry>()

/** 使われなくなってから破棄するまでの時間 */
const RELEASE_DELAY_MS = 2000

function create(svg: string): string {
    try {
        if (typeof URL.createObjectURL === "function") {
            return URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }))
        }
    } catch {
        // 作れなければ data URL にする
    }
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/** 誰も使っていなければ、少し待ってから破棄する */
function scheduleSweep(svg: string, entry: Entry) {
    if (entry.timer) clearTimeout(entry.timer)
    entry.timer = setTimeout(() => {
        entry.timer = null
        if (entry.refs > 0 || entries.get(svg) !== entry) return
        entries.delete(svg)
        if (entry.url.startsWith("blob:")) URL.revokeObjectURL(entry.url)
    }, RELEASE_DELAY_MS)
}

/** 表示用 URL（なければ作る）。描画中に呼んでよい。retain されなければ、しばらくして破棄される */
export function svgObjectUrl(svg: string): string {
    let entry = entries.get(svg)
    if (!entry) {
        entry = { url: create(svg), refs: 0, timer: null }
        entries.set(svg, entry)
        scheduleSweep(svg, entry)
    }
    return entry.url
}

/** 使い始める（effect の中で呼ぶ） */
export function retainSvgObjectUrl(svg: string) {
    const entry = entries.get(svg)
    if (!entry) return
    entry.refs += 1
    if (entry.timer) {
        clearTimeout(entry.timer)
        entry.timer = null
    }
}

/** 使い終わる（effect の片付けで呼ぶ） */
export function releaseSvgObjectUrl(svg: string) {
    const entry = entries.get(svg)
    if (!entry) return
    entry.refs = Math.max(0, entry.refs - 1)
    if (entry.refs === 0) scheduleSweep(svg, entry)
}
