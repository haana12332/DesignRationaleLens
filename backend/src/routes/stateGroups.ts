import { Router } from 'express';
import {
  addStateHandler,
  createStateGroupHandler,
  editStateHandler,
  listStateGroupsHandler,
  removeStateHandler,
  renameStateGroupHandler,
} from '../controllers/stateGroupsController';

/** 状態グループ（同じコンポーネントの別の状態をまとめる） */
export const stateGroupsRouter = Router();

stateGroupsRouter.get('/projects/:projectId/state-groups', listStateGroupsHandler);
stateGroupsRouter.post('/projects/:projectId/state-groups', createStateGroupHandler);
stateGroupsRouter.patch('/state-groups/:id', renameStateGroupHandler);
stateGroupsRouter.post('/state-groups/:id/states', addStateHandler);
stateGroupsRouter.patch('/component-states/:id', editStateHandler);
stateGroupsRouter.delete('/component-states/:id', removeStateHandler);
