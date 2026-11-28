import { Request, Response } from 'express';
import {
  getCommentsByLayerNodeId,
  createComment,
  deleteComment,
} from '../services/rationaleCommentsService';
import { CreateCommentRequest } from '../models/rationaleComment';

export async function getCommentsHandler(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  try {
    const comments = await getCommentsByLayerNodeId(id);
    res.json(comments);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function createCommentHandler(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const { content } = req.body as CreateCommentRequest;

  if (!content || content.trim() === '') {
    res.status(400).json({ error: 'content は必須です' });
    return;
  }

  try {
    const comment = await createComment(id, content);
    res.status(201).json(comment);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function deleteCommentHandler(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  try {
    await deleteComment(id);
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}
