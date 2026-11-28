import { Router } from 'express';
import {
  getCommentsHandler,
  createCommentHandler,
  deleteCommentHandler,
} from '../controllers/rationaleCommentsController';

export const rationaleCommentsRouter = Router();

rationaleCommentsRouter.get('/layer-nodes/:id/comments', getCommentsHandler);
rationaleCommentsRouter.post('/layer-nodes/:id/comments', createCommentHandler);
rationaleCommentsRouter.delete('/rationale-comments/:id', deleteCommentHandler);
