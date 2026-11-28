import { Request, Response } from 'express';
import {
  createGuiArtifact,
  getGuiArtifactsByProjectId,
  removeGuiArtifact,
  updateGuiArtifactPosition,
} from '../services/guiArtifactsService';
import { CreateGuiArtifactRequest, UpdateCanvasPositionRequest } from '../models/guiArtifact';

export async function getGuiArtifactsHandler(req: Request, res: Response): Promise<void> {
  const { projectId } = req.query as { projectId?: string };

  if (!projectId) {
    res.status(400).json({ error: 'projectId は必須です' });
    return;
  }

  try {
    const artifacts = await getGuiArtifactsByProjectId(projectId);
    res.json(artifacts);
  } catch (err) {
    console.error('[getGuiArtifacts]', err);
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function createGuiArtifactHandler(req: Request, res: Response): Promise<void> {
  const { id, projectId, name, rawSvg, canvasX, canvasY, layerNodes } = req.body as CreateGuiArtifactRequest;

  if (!name || !rawSvg || canvasX == null || canvasY == null) {
    res.status(400).json({ error: 'name, rawSvg, canvasX, canvasY は必須です' });
    return;
  }

  try {
    const result = await createGuiArtifact({ id, projectId, name, rawSvg, canvasX, canvasY, layerNodes });
    res.status(201).json(result);
  } catch (err) {
    console.error('[createGuiArtifact]', err);
    const message = (err as Error).message;
    // Supabase の statement_timeout。大きな SVG（埋め込み画像）で起きる
    if (message.includes('statement timeout')) {
      const mb = (rawSvg.length / 1024 / 1024).toFixed(1);
      res.status(413).json({ error: `SVG が大きすぎて保存が時間切れになりました（${mb}MB）。埋め込み画像を小さくしてください` });
      return;
    }
    res.status(500).json({ error: message });
  }
}

export async function deleteGuiArtifactHandler(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  try {
    await removeGuiArtifact(id);
    res.status(204).send();
  } catch (err) {
    console.error('[deleteGuiArtifact]', err);
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function updateCanvasPositionHandler(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const { canvasX, canvasY } = req.body as UpdateCanvasPositionRequest;

  if (canvasX == null || canvasY == null) {
    res.status(400).json({ error: 'canvasX と canvasY は必須です' });
    return;
  }

  try {
    const result = await updateGuiArtifactPosition(id, canvasX, canvasY);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}
