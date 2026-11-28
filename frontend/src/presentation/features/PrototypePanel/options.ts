import type { GuiElement } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"
import { layerDisplayName } from "@/domain/layerTree"

/** 同じ名前のページが複数あるときは「名前 (2)」のように番号を付けて見分けられるようにする */
export function buildPageLabels(elements: readonly GuiElement[]): Map<string, string> {
    const counts = new Map<string, number>()
    for (const el of elements) counts.set(el.name, (counts.get(el.name) ?? 0) + 1)
    const seen = new Map<string, number>()
    const labels = new Map<string, string>()
    for (const el of elements) {
        const n = (seen.get(el.name) ?? 0) + 1
        seen.set(el.name, n)
        labels.set(el.id, (counts.get(el.name) ?? 0) > 1 ? `${el.name} (${n})` : el.name)
    }
    return labels
}

/** 同じページ内のレイヤーを、ツリーの順番・インデント付きで並べる */
export function pageLayerOptions(nodes: readonly LayerNode[], svgId: string): { id: string; label: string }[] {
    const inPage = nodes.filter((n) => n.svgId === svgId)
    const options: { id: string; label: string }[] = []
    function walk(parentId: string | null, depth: number) {
        for (const child of inPage.filter((n) => n.parentId === parentId).sort((a, b) => a.order - b.order)) {
            options.push({ id: child.id, label: `${"　".repeat(depth)}${layerDisplayName(child.figmaId)}` })
            walk(child.id, depth + 1)
        }
    }
    walk(null, 0)
    return options
}
