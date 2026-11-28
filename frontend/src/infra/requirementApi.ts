import { apiClient } from "./apiClient"

/** 要件定義書。description は Markdown 形式 */
export type Requirement = {
    id: string
    projectId: string
    title: string
    description: string
    createdAt: string
    updatedAt: string
}

/** GET /api/projects/:projectId/requirements */
export async function fetchRequirements(projectId: string): Promise<Requirement[]> {
    return apiClient.get<Requirement[]>(`/projects/${projectId}/requirements`)
}

/** POST /api/projects/:projectId/requirements */
export async function createRequirement(
    projectId: string,
    input: { title: string; description: string },
): Promise<Requirement> {
    return apiClient.post<Requirement>(`/projects/${projectId}/requirements`, input)
}

/** PATCH /api/requirements/:id */
export async function updateRequirement(
    id: string,
    input: { title?: string; description?: string },
): Promise<Requirement> {
    return apiClient.patch<Requirement>(`/requirements/${id}`, input)
}

/** DELETE /api/requirements/:id */
export async function deleteRequirement(id: string): Promise<void> {
    return apiClient.delete<void>(`/requirements/${id}`)
}
