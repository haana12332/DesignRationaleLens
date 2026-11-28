import { apiClient } from "./apiClient"

/** 要件定義書に挿入した画像。url を Markdown に書く */
export type RequirementImage = {
    id: string
    projectId: string
    fileName: string
    mimeType: string
    byteSize: number
    width: number | null
    height: number | null
    /** 例: /api/requirement-images/<id> */
    url: string
    createdAt: string
}

/** POST /api/projects/:projectId/requirement-images */
export async function uploadRequirementImage(
    projectId: string,
    input: { dataUrl: string; fileName: string; width: number; height: number },
): Promise<RequirementImage> {
    return apiClient.post<RequirementImage>(`/projects/${projectId}/requirement-images`, input)
}
