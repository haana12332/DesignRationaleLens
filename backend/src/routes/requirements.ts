import { Router } from 'express';
import {
  getRequirementsHandler,
  createRequirementHandler,
  updateRequirementHandler,
  deleteRequirementHandler,
} from '../controllers/requirementsController';

export const requirementsRouter = Router();

requirementsRouter.get('/projects/:projectId/requirements', getRequirementsHandler);
requirementsRouter.post('/projects/:projectId/requirements', createRequirementHandler);
requirementsRouter.patch('/requirements/:id', updateRequirementHandler);
requirementsRouter.delete('/requirements/:id', deleteRequirementHandler);
