import { Router } from 'express';
import { uploadRequirementImageHandler, getRequirementImageHandler } from '../controllers/requirementImagesController';

export const requirementImagesRouter = Router();

requirementImagesRouter.post('/projects/:projectId/requirement-images', uploadRequirementImageHandler);
requirementImagesRouter.get('/requirement-images/:id', getRequirementImageHandler);
