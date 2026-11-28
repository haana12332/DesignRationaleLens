import type { Project, RationaleView } from "@/domain/project"
import { toRationaleView } from "@/domain/project"

import { apiClient } from "./apiClient"

export type { Project }

type ProjectDto = Omit<Project, "rationaleView"> & { rationaleView?: unknown }

const toProject = (dto: ProjectDto): Project => ({ ...dto, rationaleView: toRationaleView(dto.rationaleView) })

export async function fetchProjects(): Promise<Project[]> {
    const list = await apiClient.get<ProjectDto[]>("/projects")
    return list.map(toProject)
}

export async function createProject(name: string, rationaleView?: RationaleView): Promise<Project> {
    return toProject(await apiClient.post<ProjectDto>("/projects", { name, rationaleView }))
}

/**
 * プロジェクトを削除する。GUI 成果物・設計根拠などの関連データも一緒に消える。
 * 被験者実験のログが残っているときは 409（body.experimentSessionCount に件数）になる。force を付けるとログごと消す。
 */
export async function deleteProject(id: string, options: { force?: boolean } = {}): Promise<void> {
    await apiClient.delete<void>(`/projects/${id}${options.force ? "?force=true" : ""}`)
}
