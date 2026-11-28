import type { LayerNode, LayerType } from "@/domain/layerTree"
import type { GuiElement } from "@/domain/guiElement"
import { apiClient } from "./apiClient"

// ----------------------------------------------------------------
// GET /api/gui-artifacts?projectId=xxx
// ----------------------------------------------------------------
export type SavedLayerNode = {
    id: string
    figmaId: string
    layer: string
    parentId: string | null
    order: number
    absorbedIds: string[]
}

export type SavedGuiArtifact = {
    id: string
    name: string
    rawSvg: string
    canvasX: number
    canvasY: number
    createdAt: string
    layerNodes: SavedLayerNode[]
}

/** 保存済みの layer_nodes をアプリの LayerNode に戻す（svgId = 成果物の id） */
export function restoreLayerNodes(artifact: SavedGuiArtifact): LayerNode[] {
    return artifact.layerNodes.map((n) => ({
        id: n.id,
        figmaId: n.figmaId,
        layer: n.layer as LayerType,
        parentId: n.parentId,
        order: n.order,
        absorbedIds: n.absorbedIds,
        svgId: artifact.id,
    }))
}

/** プロジェクトに紐づく gui_artifacts を layer_nodes ごと取得する */
export async function fetchGuiArtifacts(projectId: string): Promise<SavedGuiArtifact[]> {
    return apiClient.get<SavedGuiArtifact[]>(`/gui-artifacts?projectId=${projectId}`)
}

/** gui_artifact を削除する（layer_nodes は CASCADE で自動削除） */
export async function deleteGuiArtifact(id: string): Promise<void> {
    return apiClient.delete<void>(`/gui-artifacts/${id}`)
}

/** POST /api/gui-artifacts のリクエスト */
type CreateGuiArtifactRequest = {
    id: string
    projectId?: string
    name: string
    rawSvg: string
    canvasX: number
    canvasY: number
    layerNodes: Pick<LayerNode, "id" | "figmaId" | "layer" | "parentId" | "order" | "absorbedIds">[]
}

/**
 * SVG インポート時に gui_artifact と layer_nodes を一括保存する。
 * 失敗しても画面表示には影響させないため、呼び出し元でエラーを握りつぶして構わない。
 */
export async function saveGuiArtifact(
    element: GuiElement,
    nodes: LayerNode[],
    projectId?: string,
): Promise<void> {
    const body: CreateGuiArtifactRequest = {
        id: element.id,
        projectId,
        name: element.name,
        rawSvg: element.rawSvgContent ?? "",
        canvasX: element.x,
        canvasY: element.y,
        layerNodes: nodes.map((n) => ({
            id: n.id,
            figmaId: n.figmaId,
            layer: n.layer,
            parentId: n.parentId,
            order: n.order,
            absorbedIds: n.absorbedIds,
        })),
    }
    await apiClient.post("/gui-artifacts", body)
}

/**
 * ドラッグ移動後にキャンバス上の位置を DB に反映する。
 * 失敗時は握りつぶす（次のインポートで上書きされるため）。
 */
export async function updateArtifactPosition(
    id: string,
    canvasX: number,
    canvasY: number,
): Promise<void> {
    await apiClient.patch(`/gui-artifacts/${id}`, { canvasX, canvasY })
}
