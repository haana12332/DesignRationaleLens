import { Router } from 'express';
import {
  deleteOverlayHandler,
  deleteScreenTransitionHandler,
  getPrototypeHandler,
  putOverlayHandler,
  putPageSettingsHandler,
  putScreenTransitionHandler,
} from '../controllers/prototypeController';

export const prototypeRouter = Router();

prototypeRouter.get('/projects/:projectId/prototype', getPrototypeHandler);
prototypeRouter.put('/prototype/page-settings/:artifactId', putPageSettingsHandler);
prototypeRouter.put('/prototype/screen-transitions/:layerNodeId', putScreenTransitionHandler);
prototypeRouter.delete('/prototype/screen-transitions/:layerNodeId', deleteScreenTransitionHandler);
prototypeRouter.put('/prototype/overlays/:layerNodeId', putOverlayHandler);
prototypeRouter.delete('/prototype/overlays/:layerNodeId', deleteOverlayHandler);
