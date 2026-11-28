import { Router } from 'express';
import {
  createSessionHandler,
  listSessionsHandler,
  finishSessionHandler,
  submitAttemptHandler,
  getSessionEventsHandler,
  exportCsvHandler,
} from '../controllers/experimentController';

export const experimentRouter = Router();

experimentRouter.get('/sessions', listSessionsHandler); // ?projectId=
experimentRouter.post('/sessions', createSessionHandler);
experimentRouter.patch('/sessions/:id/finish', finishSessionHandler);
experimentRouter.post('/sessions/:id/attempts', submitAttemptHandler);
experimentRouter.get('/sessions/:id/events', getSessionEventsHandler);
experimentRouter.get('/export.csv', exportCsvHandler); // ?projectId=
