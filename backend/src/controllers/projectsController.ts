import { Request, Response } from 'express';
import { DEFAULT_RATIONALE_VIEW, RATIONALE_VIEWS, RationaleView } from '../models/project';
import {
  getProjects,
  createProject,
  deleteProject,
  ProjectHasExperimentLogsError,
  ProjectNotFoundError,
} from '../services/projectsService';

export async function getProjectsHandler(_req: Request, res: Response): Promise<void> {
  try {
    const projects = await getProjects();
    res.json(projects);
  } catch (err) {
    console.error('[getProjects]', err);
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function createProjectHandler(req: Request, res: Response): Promise<void> {
  const { name, rationaleView } = req.body as { name: string; rationaleView?: unknown };

  if (!name || name.trim() === '') {
    res.status(400).json({ error: 'name は必須です' });
    return;
  }
  // 省略したときは構造ベース
  const view = rationaleView ?? DEFAULT_RATIONALE_VIEW;
  if (!RATIONALE_VIEWS.includes(view as RationaleView)) {
    res.status(400).json({ error: `rationaleView は ${RATIONALE_VIEWS.join(' / ')} のどれかです` });
    return;
  }

  try {
    const project = await createProject(name.trim(), view as RationaleView);
    res.status(201).json(project);
  } catch (err) {
    console.error('[createProject]', err);
    res.status(500).json({ error: (err as Error).message });
  }
}

/** DELETE /api/projects/:id（?force=true で被験者実験のログごと削除） */
export async function deleteProjectHandler(req: Request, res: Response): Promise<void> {
  const force = req.query.force === 'true';
  try {
    await deleteProject(req.params.id, force);
    res.status(204).send();
  } catch (err) {
    if (err instanceof ProjectHasExperimentLogsError) {
      res.status(409).json({ error: err.message, experimentSessionCount: err.experimentSessionCount });
      return;
    }
    if (err instanceof ProjectNotFoundError) {
      res.status(404).json({ error: err.message });
      return;
    }
    console.error('[deleteProject]', err);
    res.status(500).json({ error: (err as Error).message });
  }
}
