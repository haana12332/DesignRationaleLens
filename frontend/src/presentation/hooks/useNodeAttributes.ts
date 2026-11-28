import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useCallback, useMemo, useRef } from "react"

import type { GuiAttribute } from "@/domain/designDecision"
import { extractFigmaAttributes } from "@/domain/designDecision"
import type { GuiElement } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"
import { fetchProjectAttributes, saveFigmaAttributes } from "@/infra/attributeApi"

import { measureLocalBBoxes } from "./useLayerBBoxes"

/**
 * プロジェクトの GUI 属性（attribute テーブル）を読み込み、ノードごとに引けるようにする。
 * ensureFigmaAttributes で、取り込んだ SVG から Figma 由来の属性を作って保存する。
 */
export function useNodeAttributes(projectId: string | undefined) {
    const queryClient = useQueryClient()
    const queryKey = useMemo(() => ["attributes", projectId], [projectId])
    // 保存中の成果物（同じ成果物を同時に 2 回保存しない。開発時は effect が 2 回走るため）
    const pendingRef = useRef(new Set<string>())

    const query = useQuery({
        queryKey,
        queryFn: () => fetchProjectAttributes(projectId!),
        enabled: !!projectId,
    })

    /** ノード id → そのノードの属性 */
    const byNode = useMemo(() => {
        const map = new Map<string, GuiAttribute[]>()
        for (const a of query.data ?? []) {
            const list = map.get(a.layerNodeId)
            if (list) list.push(a)
            else map.set(a.layerNodeId, [a])
        }
        return map
    }, [query.data])

    /**
     * 成果物の SVG を解析して属性を保存する（DB に layer_nodes が保存された後に呼ぶ）。
     * すでにある属性は上書きしないので、何度呼んでもよい。
     */
    const ensureFigmaAttributes = useCallback(
        async (element: GuiElement, nodes: readonly LayerNode[]) => {
            const svg = element.rawSvgContent ?? element.svgContent
            if (!svg || nodes.length === 0 || pendingRef.current.has(element.id)) return
            pendingRef.current.add(element.id)
            try {
                // 位置と大きさは描画された SVG で測る（文字の幅などはブラウザでしか分からない）
                const bboxes = measureLocalBBoxes(element.svgContent ?? svg, nodes)
                const drafts = extractFigmaAttributes({ svg, nodes, bboxes, pageOrigin: { x: element.x, y: element.y } })
                await saveFigmaAttributes(element.id, drafts)
                await queryClient.invalidateQueries({ queryKey })
            } finally {
                pendingRef.current.delete(element.id)
            }
        },
        [queryClient, queryKey],
    )

    /** 読み込み済みの属性が 1 つもない成果物だけ、属性を作る（属性ができる前に取り込んだ成果物向け） */
    const ensureMissing = useCallback(
        async (elements: readonly GuiElement[], nodes: readonly LayerNode[]) => {
            if (!projectId) return
            const existing = await queryClient.fetchQuery({ queryKey, queryFn: () => fetchProjectAttributes(projectId) })
            const withAttributes = new Set(existing.map((a) => a.layerNodeId))
            for (const element of elements) {
                const own = nodes.filter((n) => n.svgId === element.id)
                if (own.length > 0 && !own.some((n) => withAttributes.has(n.id))) {
                    await ensureFigmaAttributes(element, own)
                }
            }
        },
        [projectId, queryClient, queryKey, ensureFigmaAttributes],
    )

    /** 属性 id → 属性（影響元 source の表示に使う） */
    const byId = useMemo(() => new Map((query.data ?? []).map((a) => [a.id, a])), [query.data])

    return {
        byNode,
        byId,
        isLoading: query.isLoading,
        error: query.error as Error | null,
        ensureFigmaAttributes,
        ensureMissing,
    }
}
