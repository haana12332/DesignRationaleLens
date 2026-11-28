import { Request, Response } from 'express';
import { getProjectAttributes, findForeignNodeIds, saveFigmaAttributes } from '../services/attributesService';
import { AttributeDraft } from '../models/attribute';

export async function getProjectAttributesHandler(req: Request, res: Response): Promise<void> {
  try {
    res.json(await getProjectAttributes(req.params.projectId));
  } catch (err) {
    console.error('[getProjectAttributes]', err);
    res.status(500).json({ error: (err as Error).message });
  }
}

const isDraft = (d: unknown): d is AttributeDraft =>
  typeof d === 'object' && d !== null &&
  typeof (d as AttributeDraft).layerNodeId === 'string' &&
  typeof (d as AttributeDraft).attributeType === 'string' && (d as AttributeDraft).attributeType !== '' &&
  (d as AttributeDraft).value !== undefined;

/** POST /api/gui-artifacts/:id/attributes  { attributes: AttributeDraft[] } */
export async function saveFigmaAttributesHandler(req: Request, res: Response): Promise<void> {
  const drafts = (req.body as { attributes?: unknown }).attributes;
  if (!Array.isArray(drafts) || !drafts.every(isDraft)) {
    res.status(400).json({ error: 'attributes は { layerNodeId, attributeType, value } の配列で指定してください' });
    return;
  }

  try {
    const foreign = await findForeignNodeIds(req.params.id, drafts);
    if (foreign.length > 0) {
      res.status(400).json({ error: `この成果物に属さないノードが含まれています: ${foreign.join(', ')}` });
      return;
    }
    await saveFigmaAttributes(drafts);
    res.status(204).send();
  } catch (err) {
    console.error('[saveFigmaAttributes]', err);
    res.status(500).json({ error: (err as Error).message });
  }
}
