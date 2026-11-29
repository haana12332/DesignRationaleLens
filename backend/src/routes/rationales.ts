import { Router } from 'express';
import {
  getNodeRationalesHandler,
  getLayerNodeIdsWithRationalesHandler,
  getLinkRationalesHandler,
  getOverlayRationalesHandler,
  getStateRationalesHandler,
  getProjectRationalesHandler,
  getUnlinkedRationalesHandler,
  importProjectRationalesHandler,
  linkRationaleHandler,
  createRationaleHandler,
  updateRationaleHandler,
  deleteRationaleHandler,
} from '../controllers/rationalesController';

export const rationalesRouter = Router();

rationalesRouter.post('/layer-nodes/rationale-presence', getLayerNodeIdsWithRationalesHandler);
rationalesRouter.get('/layer-nodes/:id/rationales', getNodeRationalesHandler);
rationalesRouter.get('/links/:sourceLayerNodeId/rationales', getLinkRationalesHandler);
rationalesRouter.get('/overlays/:id/rationales', getOverlayRationalesHandler);
rationalesRouter.get('/component-states/:id/rationales', getStateRationalesHandler);
rationalesRouter.get('/projects/:id/rationales', getProjectRationalesHandler);
rationalesRouter.get('/projects/:id/rationales/unlinked', getUnlinkedRationalesHandler);
rationalesRouter.post('/projects/:id/rationales/import', importProjectRationalesHandler);
rationalesRouter.post('/rationales', createRationaleHandler);
rationalesRouter.patch('/rationales/:id', updateRationaleHandler);
rationalesRouter.patch('/rationales/:id/link', linkRationaleHandler);
rationalesRouter.delete('/rationales/:id', deleteRationaleHandler);
