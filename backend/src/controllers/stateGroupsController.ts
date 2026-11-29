import { Request, Response } from 'express';
import { StateConflictError } from '../models/stateGroup';
import {
  addState,
  createStateGroup,
  editState,
  listStateGroups,
  removeState,
  renameStateGroup,
  StateGroupNotFoundError,
  StateInput,
} from '../services/stateGroupsService';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 失敗したときの応答をそろえる */
function fail(res: Response, label: string, err: unknown): void {
  if (err instanceof StateGroupNotFoundError) {
    res.status(404).json({ error: err.message });
    return;
  }
  if (err instanceof StateConflictError) {
    res.status(409).json({ error: err.message });
    return;
  }
  console.error(`[${label}]`, err);
  res.status(500).json({ error: (err as Error).message });
}

/** { layerNodeId, stateName } を確かめる。正しくなければ理由を返す */
function parseState(value: unknown): StateInput | string {
  const v = value as Partial<StateInput> | null;
  if (!v || typeof v.layerNodeId !== 'string' || !UUID_PATTERN.test(v.layerNodeId)) return 'layerNodeId を指定してください';
  if (typeof v.stateName !== 'string' || v.stateName.trim() === '') return '状態名を入力してください';
  return { layerNodeId: v.layerNodeId, stateName: v.stateName.trim().slice(0, 100) };
}

/** GET /api/projects/:projectId/state-groups */
export async function listStateGroupsHandler(req: Request, res: Response): Promise<void> {
  try {
    res.json(await listStateGroups(req.params.projectId));
  } catch (err) {
    fail(res, 'listStateGroups', err);
  }
}

/** POST /api/projects/:projectId/state-groups  { name, states: [{ layerNodeId, stateName }] } */
export async function createStateGroupHandler(req: Request, res: Response): Promise<void> {
  const body = req.body as { name?: unknown; states?: unknown };
  if (!Array.isArray(body.states) || body.states.length < 2) {
    res.status(400).json({ error: '状態を 2 つ以上指定してください' });
    return;
  }
  const states: StateInput[] = [];
  for (const s of body.states) {
    const parsed = parseState(s);
    if (typeof parsed === 'string') {
      res.status(400).json({ error: parsed });
      return;
    }
    states.push(parsed);
  }
  if (new Set(states.map((s) => s.layerNodeId)).size !== states.length) {
    res.status(400).json({ error: '同じレイヤーを 2 回指定しています' });
    return;
  }
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 200) : '';
  try {
    res.status(201).json(await createStateGroup(req.params.projectId, name, states));
  } catch (err) {
    fail(res, 'createStateGroup', err);
  }
}

/** PATCH /api/state-groups/:id  { name } */
export async function renameStateGroupHandler(req: Request, res: Response): Promise<void> {
  const { name } = req.body as { name?: unknown };
  if (typeof name !== 'string') {
    res.status(400).json({ error: 'name を指定してください' });
    return;
  }
  try {
    res.json(await renameStateGroup(req.params.id, name.trim().slice(0, 200)));
  } catch (err) {
    fail(res, 'renameStateGroup', err);
  }
}

/** POST /api/state-groups/:id/states  { layerNodeId, stateName } */
export async function addStateHandler(req: Request, res: Response): Promise<void> {
  const parsed = parseState(req.body);
  if (typeof parsed === 'string') {
    res.status(400).json({ error: parsed });
    return;
  }
  try {
    res.status(201).json(await addState(req.params.id, parsed));
  } catch (err) {
    fail(res, 'addState', err);
  }
}

/** PATCH /api/component-states/:id  { stateName?, isBase?, sortOrder? } */
export async function editStateHandler(req: Request, res: Response): Promise<void> {
  const body = req.body as { stateName?: unknown; isBase?: unknown; sortOrder?: unknown };
  const patch: { stateName?: string; isBase?: boolean; sortOrder?: number } = {};
  if (body.stateName !== undefined) {
    if (typeof body.stateName !== 'string' || body.stateName.trim() === '') {
      res.status(400).json({ error: '状態名を入力してください' });
      return;
    }
    patch.stateName = body.stateName.trim().slice(0, 100);
  }
  if (body.isBase !== undefined) {
    if (body.isBase !== true) {
      res.status(400).json({ error: '基本状態は、別の状態を基本状態にすると移ります（isBase には true だけ指定できます）' });
      return;
    }
    patch.isBase = true;
  }
  if (body.sortOrder !== undefined) {
    if (typeof body.sortOrder !== 'number' || !Number.isInteger(body.sortOrder)) {
      res.status(400).json({ error: 'sortOrder は整数で指定してください' });
      return;
    }
    patch.sortOrder = body.sortOrder;
  }
  try {
    res.json(await editState(req.params.id, patch));
  } catch (err) {
    fail(res, 'editState', err);
  }
}

/** DELETE /api/component-states/:id  残りが 1 つ以下ならグループごと消す（応答の group は null） */
export async function removeStateHandler(req: Request, res: Response): Promise<void> {
  try {
    res.json({ group: await removeState(req.params.id) });
  } catch (err) {
    fail(res, 'removeState', err);
  }
}
