import { Request, Response } from 'express';
import {
  getNodeRationales,
  getLinkRationales,
  getOverlayRationales,
  getStateRationales,
  getProjectRationales,
  getLayerNodeIdsWithRationales,
  getUnlinkedRationales,
  importProjectRationales,
  linkRationale,
  createRationale,
  updateRationale,
  removeRationale,
  RationaleTargetNotFoundError,
  ProjectNotFoundError,
} from '../services/rationalesService';
import { CreateRationaleRequest, UpdateRationaleRequest, BulkRationaleRow } from '../models/rationale';

/**
 * 設計時の判断型 9 種と、オーバレイ設計（overlay）。DB の CHECK 制約（migrations/027）と同じ。
 * 出典はスプレッドシート「[重要]設計時の判断型一覧」。フロントエンドの domain/designDecision/types と合わせる
 */
const DETERMINE_TYPES = new Set([
  'object_creation', 'object_scope', 'token_class_design', 'static_property', 'dynamic_property',
  'arrangement', 'state_design', 'data_input', 'state_transition',
  'overlay',
]);
/** 状態（状態グループの 1 要素）に付けられる判断型。「状態設計」だけ（フロントエンドの types/stateDesign.ts と同じ） */
const STATE_DETERMINE_TYPES = new Set(['state_design']);
/** payload（画像を含む）の上限 */
const MAX_PAYLOAD_BYTES = 8 * 1024 * 1024;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isId = (v: unknown): v is string => typeof v === 'string' && v !== '';

/** content と payload の共通チェック。問題があればエラーメッセージ */
function checkBody(body: { content?: unknown; payload?: unknown; operationContent?: unknown }): string | null {
  if (typeof body.content !== 'string') return 'content は文字列で指定してください';
  if (!isObject(body.payload)) return 'payload はオブジェクトで指定してください';
  if (Buffer.byteLength(JSON.stringify(body.payload)) > MAX_PAYLOAD_BYTES) return '画像が大きすぎます（合計 8MB まで）';
  if ('operationContent' in body && body.operationContent !== null && typeof body.operationContent !== 'string')
    return 'operationContent は文字列か null で指定してください';
  return null;
}

function checkTarget(target: unknown): string | null {
  if (!isObject(target)) return 'target を指定してください';
  if (target.kind === 'component' && isId(target.layerNodeId)) return null;
  if (target.kind === 'attribute' && isId(target.layerNodeId) && isId(target.attributeType)) return null;
  if (target.kind === 'link' && isId(target.sourceLayerNodeId)) return null;
  if (target.kind === 'overlay' && isId(target.overlayId)) return null;
  if (target.kind === 'state' && isId(target.stateId)) return null;
  return 'target の形が正しくありません';
}

function fail(res: Response, label: string, err: unknown): void {
  console.error(`[${label}]`, err);
  res.status(500).json({ error: (err as Error).message });
}

export async function getNodeRationalesHandler(req: Request, res: Response): Promise<void> {
  try {
    res.json(await getNodeRationales(req.params.id));
  } catch (err) {
    fail(res, 'getNodeRationales', err);
  }
}

/** body: { layerNodeIds: string[] } → 判断型の設計根拠が付いているノードの id の配列 */
export async function getLayerNodeIdsWithRationalesHandler(req: Request, res: Response): Promise<void> {
  const ids = (req.body as { layerNodeIds?: unknown })?.layerNodeIds;
  if (!Array.isArray(ids) || !ids.every(isId)) {
    res.status(400).json({ error: 'layerNodeIds は文字列の配列で指定してください' });
    return;
  }
  try {
    res.json(await getLayerNodeIdsWithRationales(ids));
  } catch (err) {
    fail(res, 'getLayerNodeIdsWithRationales', err);
  }
}

export async function getLinkRationalesHandler(req: Request, res: Response): Promise<void> {
  try {
    res.json(await getLinkRationales(req.params.sourceLayerNodeId));
  } catch (err) {
    fail(res, 'getLinkRationales', err);
  }
}

export async function getOverlayRationalesHandler(req: Request, res: Response): Promise<void> {
  try {
    res.json(await getOverlayRationales(req.params.id));
  } catch (err) {
    fail(res, 'getOverlayRationales', err);
  }
}

/** GET /api/component-states/:id/rationales  状態に付いた設計根拠 */
export async function getStateRationalesHandler(req: Request, res: Response): Promise<void> {
  try {
    res.json(await getStateRationales(req.params.id));
  } catch (err) {
    fail(res, 'getStateRationales', err);
  }
}

export async function getProjectRationalesHandler(req: Request, res: Response): Promise<void> {
  try {
    res.json(await getProjectRationales(req.params.id));
  } catch (err) {
    fail(res, 'getProjectRationales', err);
  }
}

export async function createRationaleHandler(req: Request, res: Response): Promise<void> {
  const body = req.body as Partial<CreateRationaleRequest>;
  const typeProblem =
    typeof body.determineType === 'string' && DETERMINE_TYPES.has(body.determineType) ? null : 'determineType が正しくありません';
  // オーバレイ設計の設計根拠はオーバレイにだけ付き、オーバレイには判断型を付けない
  const isOverlayTarget = isObject(body.target) && body.target.kind === 'overlay';
  const overlayProblem =
    isOverlayTarget !== (body.determineType === 'overlay') ? 'オーバレイには determineType = overlay の設計根拠だけを付けられます' : null;
  // 状態には「状態の設計判断」「状態遷移の設計判断」だけを付ける
  const stateProblem =
    isObject(body.target) && body.target.kind === 'state' && !STATE_DETERMINE_TYPES.has(String(body.determineType))
      ? '状態には「状態設計」だけを付けられます'
      : null;
  const problem = typeProblem ?? checkTarget(body.target) ?? overlayProblem ?? stateProblem ?? checkBody(body);
  if (problem) {
    res.status(400).json({ error: problem });
    return;
  }
  try {
    res.status(201).json(await createRationale(body as CreateRationaleRequest));
  } catch (err) {
    if (err instanceof RationaleTargetNotFoundError) {
      res.status(404).json({ error: err.message });
      return;
    }
    fail(res, 'createRationale', err);
  }
}

export async function updateRationaleHandler(req: Request, res: Response): Promise<void> {
  const body = req.body as Partial<UpdateRationaleRequest>;
  // 時系列型の編集では、判断型と付け先も変えられる（オーバレイには付け替えない）
  const typeProblem =
    body.determineType === undefined || (typeof body.determineType === 'string' && DETERMINE_TYPES.has(body.determineType) && body.determineType !== 'overlay')
      ? null
      : 'determineType が正しくありません';
  const targetProblem =
    !('target' in body) || body.target === null
      ? null
      : isObject(body.target) && (body.target.kind === 'overlay' || body.target.kind === 'state')
        ? 'オーバレイ・状態には付け替えられません'
        : checkTarget(body.target);
  const problem = typeProblem ?? targetProblem ?? checkBody(body);
  if (problem) {
    res.status(400).json({ error: problem });
    return;
  }
  try {
    const updated = await updateRationale(req.params.id, body as UpdateRationaleRequest);
    if (!updated) {
      res.status(404).json({ error: '設計根拠が見つかりません' });
      return;
    }
    res.json(updated);
  } catch (err) {
    if (err instanceof RationaleTargetNotFoundError) {
      res.status(404).json({ error: err.message });
      return;
    }
    fail(res, 'updateRationale', err);
  }
}

export async function deleteRationaleHandler(req: Request, res: Response): Promise<void> {
  try {
    await removeRationale(req.params.id);
    res.status(204).send();
  } catch (err) {
    fail(res, 'deleteRationale', err);
  }
}

export async function getUnlinkedRationalesHandler(req: Request, res: Response): Promise<void> {
  try {
    const layer = typeof req.query.layer === 'string' ? req.query.layer : undefined;
    res.json(await getUnlinkedRationales(req.params.id, layer));
  } catch (err) {
    fail(res, 'getUnlinkedRationales', err);
  }
}

export async function importProjectRationalesHandler(req: Request, res: Response): Promise<void> {
  const body = req.body as { rows?: unknown };
  if (!Array.isArray(body.rows) || body.rows.length === 0) {
    res.status(400).json({ error: 'rows は空でない配列で指定してください' });
    return;
  }
  for (const row of body.rows as Partial<BulkRationaleRow>[]) {
    if (typeof row.determineType !== 'string' || !DETERMINE_TYPES.has(row.determineType)) {
      res.status(400).json({ error: `determineType が正しくありません: ${row.determineType}` });
      return;
    }
    if (typeof row.content !== 'string') {
      res.status(400).json({ error: 'content は文字列で指定してください' });
      return;
    }
    if (typeof row.payload !== 'object' || row.payload === null || Array.isArray(row.payload)) {
      res.status(400).json({ error: 'payload はオブジェクトで指定してください' });
      return;
    }
    if (row.target !== undefined && row.target !== null) {
      const targetProblem = isObject(row.target) && row.target.kind === 'overlay' ? 'オーバレイには付けられません' : checkTarget(row.target);
      if (targetProblem) {
        res.status(400).json({ error: targetProblem });
        return;
      }
    }
  }
  try {
    const result = await importProjectRationales(req.params.id, body.rows as BulkRationaleRow[]);
    res.status(201).json(result);
  } catch (err) {
    if (err instanceof ProjectNotFoundError) {
      res.status(404).json({ error: (err as Error).message });
      return;
    }
    fail(res, 'importProjectRationales', err);
  }
}

export async function linkRationaleHandler(req: Request, res: Response): Promise<void> {
  const body = req.body as { layerNodeId?: unknown };
  if (typeof body.layerNodeId !== 'string' || body.layerNodeId === '') {
    res.status(400).json({ error: 'layerNodeId を指定してください' });
    return;
  }
  try {
    const result = await linkRationale(req.params.id, body.layerNodeId);
    res.json(result);
  } catch (err) {
    if ((err as Error).message === '設計根拠が見つかりません') {
      res.status(404).json({ error: (err as Error).message });
      return;
    }
    fail(res, 'linkRationale', err);
  }
}
