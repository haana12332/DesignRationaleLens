import { Router } from 'express';
import { getProjectAttributesHandler, saveFigmaAttributesHandler } from '../controllers/attributesController';

export const attributesRouter = Router();

attributesRouter.get('/projects/:projectId/attributes', getProjectAttributesHandler);
attributesRouter.post('/gui-artifacts/:id/attributes', saveFigmaAttributesHandler);
