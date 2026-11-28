import { Request, Response } from 'express';
import {
  uploadRequirementImage,
  getRequirementImage,
  InvalidImageError,
  UploadRequirementImageInput,
} from '../services/requirementImagesService';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** POST /api/projects/:projectId/requirement-images  { dataUrl, fileName?, width?, height? } */
export async function uploadRequirementImageHandler(req: Request, res: Response): Promise<void> {
  const body = req.body as Partial<UploadRequirementImageInput>;
  if (typeof body.dataUrl !== 'string' || body.dataUrl === '') {
    res.status(400).json({ error: 'dataUrl を指定してください' });
    return;
  }
  if (body.fileName !== undefined && typeof body.fileName !== 'string') {
    res.status(400).json({ error: 'fileName は文字列で指定してください' });
    return;
  }
  try {
    const image = await uploadRequirementImage(req.params.projectId, {
      dataUrl: body.dataUrl,
      fileName: body.fileName,
      width: body.width,
      height: body.height,
    });
    res.status(201).json(image);
  } catch (err) {
    if (err instanceof InvalidImageError) {
      res.status(400).json({ error: err.message });
      return;
    }
    console.error('[uploadRequirementImage]', err);
    res.status(500).json({ error: (err as Error).message });
  }
}

/** GET /api/requirement-images/:id  画像本体を返す */
export async function getRequirementImageHandler(req: Request, res: Response): Promise<void> {
  if (!UUID_PATTERN.test(req.params.id)) {
    res.status(404).json({ error: '画像が見つかりません' });
    return;
  }
  try {
    const image = await getRequirementImage(req.params.id);
    if (!image) {
      res.status(404).json({ error: '画像が見つかりません' });
      return;
    }
    res.setHeader('Content-Type', image.mimeType);
    res.setHeader('Content-Length', String(image.body.length));
    // 同じ id の画像は変わらないので、長くキャッシュしてよい
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(image.body);
  } catch (err) {
    console.error('[getRequirementImage]', err);
    res.status(500).json({ error: (err as Error).message });
  }
}
