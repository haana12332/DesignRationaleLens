import { Router } from 'express';
import { getProjectsHandler, createProjectHandler, deleteProjectHandler } from '../controllers/projectsController';

export const projectsRouter = Router();

projectsRouter.get('/', getProjectsHandler);
projectsRouter.post('/', createProjectHandler);
projectsRouter.delete('/:id', deleteProjectHandler);
