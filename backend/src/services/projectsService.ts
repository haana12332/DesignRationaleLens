import { selectAllProjects, insertProject, deleteProjectById, ProjectResponse, ProjectRow, RationaleView } from '../models/project';
import { countExperimentSessionsByProjectId } from '../models/experimentSession';

export class ProjectNotFoundError extends Error {}

/** 被験者実験のログが残っているプロジェクトは、force を付けないと削除しない（研究データを誤って消さないように） */
export class ProjectHasExperimentLogsError extends Error {
  constructor(readonly experimentSessionCount: number) {
    super(`このプロジェクトには被験者実験のログが ${experimentSessionCount} 件あります。削除するとログも消えます`);
  }
}

function toResponse(r: ProjectRow): ProjectResponse {
  return {
    id: r.id,
    name: r.name,
    rationaleView: r.rationale_view,
    createdAt: r.created_at,
  };
}

export async function getProjects(): Promise<ProjectResponse[]> {
  const rows = await selectAllProjects();
  return rows.map(toResponse);
}

export async function deleteProject(id: string, force: boolean): Promise<void> {
  if (!force) {
    const count = await countExperimentSessionsByProjectId(id);
    if (count > 0) throw new ProjectHasExperimentLogsError(count);
  }
  const deleted = await deleteProjectById(id);
  if (!deleted) throw new ProjectNotFoundError('プロジェクトが見つかりません');
}

export async function createProject(name: string, rationaleView: RationaleView): Promise<ProjectResponse> {
  const row = await insertProject(name, rationaleView);
  return toResponse(row);
}
