import { Router } from 'express';
import {
  getGuiArtifactsHandler,
  createGuiArtifactHandler,
  deleteGuiArtifactHandler,
  updateCanvasPositionHandler,
} from '../controllers/guiArtifactsController';

export const guiArtifactsRouter = Router();

guiArtifactsRouter.get('/', getGuiArtifactsHandler);
guiArtifactsRouter.post('/', createGuiArtifactHandler);
guiArtifactsRouter.delete('/:id', deleteGuiArtifactHandler);
guiArtifactsRouter.patch('/:id', updateCanvasPositionHandler);
