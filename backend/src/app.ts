import 'dotenv/config';
import express from 'express';
import { supabase } from './config/supabase';
import { guiArtifactsRouter } from './routes/guiArtifacts';
import { rationaleCommentsRouter } from './routes/rationaleComments';
import { projectsRouter } from './routes/projects';
import { prototypeRouter } from './routes/prototype';
import { requirementsRouter } from './routes/requirements';
import { attributesRouter } from './routes/attributes';
import { rationalesRouter } from './routes/rationales';
import { experimentRouter } from './routes/experiment';
import { requirementImagesRouter } from './routes/requirementImages';
import { stateGroupsRouter } from './routes/stateGroups';

const app = express();

// SVG 文字列が大きいため上限を引き上げる（画像を埋め込んだ SVG は 20MB を超えることがある。例: P_home.svg）
app.use(express.json({ limit: '50mb' }));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/health/db', async (_req, res) => {
  const { error } = await supabase.from('_health').select('*').limit(1);
  if (error) {
    res.status(500).json({ status: 'error', message: error.message });
  } else {
    res.json({ status: 'ok' });
  }
});

// ----------------------------------------------------------------
// API ルート
// ----------------------------------------------------------------
app.use('/api/gui-artifacts', guiArtifactsRouter);
app.use('/api', rationaleCommentsRouter); // /api/layer-nodes/:id/comments など
app.use('/api/projects',projectsRouter)
app.use('/api', prototypeRouter); // /api/projects/:id/prototype, /api/prototype/...
app.use('/api', requirementsRouter); // /api/projects/:id/requirements, /api/requirements/:id
app.use('/api', attributesRouter); // /api/projects/:id/attributes, /api/gui-artifacts/:id/attributes
app.use('/api', rationalesRouter); // /api/layer-nodes/:id/rationales, /api/links/:id/rationales, /api/rationales
app.use('/api/experiment', experimentRouter); // 被験者実験の操作ログ（/api/experiment/sessions など）
app.use('/api', requirementImagesRouter); // /api/projects/:id/requirement-images, /api/requirement-images/:id
app.use('/api', stateGroupsRouter); // /api/projects/:id/state-groups, /api/state-groups/:id, /api/component-states/:id
export { app };
