import type { AttributeDraft, GuiAttribute } from "@/domain/designDecision"

import { apiClient } from "./apiClient"

/** プロジェクト内の全ノードの属性 */
export async function fetchProjectAttributes(projectId: string): Promise<GuiAttribute[]> {
    return apiClient.get<GuiAttribute[]>(`/projects/${projectId}/attributes`)
}

/**
 * 取り込んだ GUI 成果物の Figma 由来の属性を保存する。
 * 同じノード・同じ attribute_type の行がすでにあれば上書きしない（何度呼んでも重複しない）。
 */
export async function saveFigmaAttributes(artifactId: string, attributes: AttributeDraft[]): Promise<void> {
    await apiClient.post(`/gui-artifacts/${artifactId}/attributes`, { attributes })
}
