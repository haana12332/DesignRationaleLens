import { Request, Response } from 'express';
import { getRequirements, createRequirement, updateRequirement, removeRequirement } from '../services/requirementsService';
import { CreateRequirementRequest, UpdateRequirementRequest } from '../models/requirement';

const isBlank = (s: unknown) => typeof s !== 'string' || s.trim() === '';

export async function getRequirementsHandler(req: Request, res: Response): Promise<void> {
  try {
    res.json(await getRequirements(req.params.projectId));
  } catch (err) {
    console.error('[getRequirements]', err);
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function createRequirementHandler(req: Request, res: Response): Promise<void> {
  const body = req.body as CreateRequirementRequest;

  if (isBlank(body.title)) {
    res.status(400).json({ error: 'title は必須です' });
    return;
  }
  if (body.description !== undefined && typeof body.description !== 'string') {
    res.status(400).json({ error: 'description は文字列で指定してください' });
    return;
  }

  try {
    res.status(201).json(await createRequirement(req.params.projectId, body));
  } catch (err) {
    console.error('[createRequirement]', err);
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function updateRequirementHandler(req: Request, res: Response): Promise<void> {
  const body = req.body as UpdateRequirementRequest;

  if (body.title !== undefined && isBlank(body.title)) {
    res.status(400).json({ error: 'title は空にできません' });
    return;
  }
  if (body.description !== undefined && typeof body.description !== 'string') {
    res.status(400).json({ error: 'description は文字列で指定してください' });
    return;
  }

  try {
    const updated = await updateRequirement(req.params.id, body);
    if (!updated) {
      res.status(404).json({ error: '要件定義書が見つかりません' });
      return;
    }
    res.json(updated);
  } catch (err) {
    console.error('[updateRequirement]', err);
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function deleteRequirementHandler(req: Request, res: Response): Promise<void> {
  try {
    await removeRequirement(req.params.id);
    res.status(204).send();
  } catch (err) {
    console.error('[deleteRequirement]', err);
    res.status(500).json({ error: (err as Error).message });
  }
}
