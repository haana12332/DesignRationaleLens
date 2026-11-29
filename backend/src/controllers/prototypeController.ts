import { Request, Response } from 'express';
import {
  getPrototype,
  removeOverlay,
  removeScreenTransition,
  saveOverlay,
  savePageSettings,
  saveScreenTransition,
} from '../services/prototypeService';
import {
  OVERLAY_APPEARANCES,
  OVERLAY_POSITION_TYPES,
  OverlayPositionType,
  OVERLAY_TRIGGER_TYPES,
  OverlayDismiss,
  SCREEN_TRANSITION_ACTIONS,
  SCROLL_DIRECTIONS,
  TRANSITION_ANIMATIONS,
  UpsertOverlayRequest,
  UpsertPageSettingsRequest,
  UpsertScreenTransitionRequest,
} from '../models/prototype';

/** null または正の数なら OK（表示枠のサイズ用） */
function isSizeOrNull(value: unknown): boolean {
  return value === null || (typeof value === 'number' && Number.isFinite(value) && value > 0);
}

/** 消失の条件：種類が正しく、重複がなく、時間経過なら ms が正の数 */
/** 表示場所。省略は可（既定の場所になる）。手動は有限の数の x・y が要る */
export function isValidOverlayPosition(value: unknown): boolean {
  if (value === undefined) return true;
  if (typeof value !== 'object' || value === null) return false;
  const v = value as { type?: unknown; x?: unknown; y?: unknown };
  if (!OVERLAY_POSITION_TYPES.includes(v.type as OverlayPositionType)) return false;
  if (v.type !== 'manual') return true;
  return typeof v.x === 'number' && Number.isFinite(v.x) && typeof v.y === 'number' && Number.isFinite(v.y);
}

export function isValidDismiss(value: unknown): value is OverlayDismiss[] {
  if (!Array.isArray(value)) return false;
  const seen = new Set<string>();
  for (const d of value) {
    if (!d || typeof d !== 'object') return false;
    const type = (d as { type?: unknown }).type;
    if (type !== 'timeout' && type !== 'outside_click' && type !== 'close_button') return false;
    if (seen.has(type)) return false;
    seen.add(type);
    if (type === 'timeout') {
      const ms = (d as { ms?: unknown }).ms;
      if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return false;
    }
  }
  return true;
}

export async function getPrototypeHandler(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;

  try {
    res.json(await getPrototype(projectId));
  } catch (err) {
    console.error('[getPrototype]', err);
    res.status(500).json({ error: (err as Error).message });
  }
}

/** scrollLayers: [{ layerNodeId, direction }]。同じレイヤーは 1 つまで */
function isValidScrollLayers(value: unknown): boolean {
  if (!Array.isArray(value)) return false;
  const ids = new Set<string>();
  for (const item of value) {
    if (typeof item !== 'object' || item === null) return false;
    const { layerNodeId, direction } = item as { layerNodeId?: unknown; direction?: unknown };
    if (typeof layerNodeId !== 'string' || layerNodeId === '' || ids.has(layerNodeId)) return false;
    if (direction !== 'vertical' && direction !== 'horizontal' && direction !== 'both') return false;
    ids.add(layerNodeId);
  }
  return true;
}

/** stickyLayers: [{ layerNodeId, edge, keepAfterStuck }]。同じレイヤーは 1 つまで、常に固定するレイヤーとは重ねない */
function isValidStickyLayers(value: unknown, fixedLayerNodeIds: unknown[]): boolean {
  if (!Array.isArray(value)) return false;
  const ids = new Set<string>();
  for (const item of value) {
    if (typeof item !== 'object' || item === null) return false;
    const { layerNodeId, edge, keepAfterStuck } = item as { layerNodeId?: unknown; edge?: unknown; keepAfterStuck?: unknown };
    if (typeof layerNodeId !== 'string' || layerNodeId === '' || ids.has(layerNodeId)) return false;
    if (fixedLayerNodeIds.includes(layerNodeId)) return false;
    if (edge !== 'top' && edge !== 'bottom') return false;
    if (typeof keepAfterStuck !== 'boolean') return false;
    ids.add(layerNodeId);
  }
  return true;
}

export async function putPageSettingsHandler(req: Request, res: Response): Promise<void> {
  const { artifactId } = req.params;
  const body = req.body as UpsertPageSettingsRequest;

  if (
    !body.projectId ||
    !isSizeOrNull(body.viewportWidth) ||
    !isSizeOrNull(body.viewportHeight) ||
    !SCROLL_DIRECTIONS.includes(body.scrollDirection) ||
    !Array.isArray(body.fixedLayerNodeIds) ||
    !isValidScrollLayers(body.scrollLayers ?? []) ||
    !isValidStickyLayers(body.stickyLayers ?? [], body.fixedLayerNodeIds)
  ) {
    res.status(400).json({
      error: 'projectId, viewportWidth, viewportHeight, scrollDirection, fixedLayerNodeIds, scrollLayers, stickyLayers が不正です',
    });
    return;
  }
  body.scrollLayers = body.scrollLayers ?? [];
  body.stickyLayers = body.stickyLayers ?? [];

  try {
    res.json(await savePageSettings(artifactId, body));
  } catch (err) {
    console.error('[putPageSettings]', err);
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function putScreenTransitionHandler(req: Request, res: Response): Promise<void> {
  const { layerNodeId } = req.params;
  const body = req.body as UpsertScreenTransitionRequest;

  if (
    !body.projectId ||
    !SCREEN_TRANSITION_ACTIONS.includes(body.action) ||
    !TRANSITION_ANIMATIONS.includes(body.animation)
  ) {
    res.status(400).json({ error: 'projectId, action, animation が不正です' });
    return;
  }
  if (body.action === 'navigate' && !body.destinationArtifactId) {
    res.status(400).json({ error: 'navigate には destinationArtifactId が必要です' });
    return;
  }
  if (body.action === 'scroll_to' && !body.destinationLayerNodeId) {
    res.status(400).json({ error: 'scroll_to には destinationLayerNodeId が必要です' });
    return;
  }

  try {
    res.json(await saveScreenTransition(layerNodeId, body));
  } catch (err) {
    console.error('[putScreenTransition]', err);
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function deleteScreenTransitionHandler(req: Request, res: Response): Promise<void> {
  const { layerNodeId } = req.params;

  try {
    await removeScreenTransition(layerNodeId);
    res.status(204).send();
  } catch (err) {
    console.error('[deleteScreenTransition]', err);
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function putOverlayHandler(req: Request, res: Response): Promise<void> {
  const { layerNodeId } = req.params;
  const body = req.body as UpsertOverlayRequest;

  if (
    !body.projectId ||
    !body.screenArtifactId ||
    !body.overlayArtifactId ||
    body.screenArtifactId === body.overlayArtifactId ||
    typeof body.name !== 'string' ||
    (body.id !== undefined && !/^[0-9a-f-]{36}$/i.test(String(body.id))) ||
    !body.trigger ||
    !OVERLAY_TRIGGER_TYPES.includes(body.trigger.type) ||
    typeof body.trigger.detail !== 'string' ||
    !OVERLAY_APPEARANCES.includes(body.appearance) ||
    !isValidOverlayPosition(body.position) ||
    !isValidDismiss(body.dismiss) ||
    (body.closeLayerNodeId !== null && typeof body.closeLayerNodeId !== 'string')
  ) {
    res.status(400).json({
      error: 'projectId, screenArtifactId, overlayArtifactId, name, trigger, appearance, position, dismiss, closeLayerNodeId が不正です',
    });
    return;
  }

  try {
    res.json(await saveOverlay(layerNodeId, body));
  } catch (err) {
    console.error('[putOverlay]', err);
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function deleteOverlayHandler(req: Request, res: Response): Promise<void> {
  const { layerNodeId } = req.params;

  try {
    await removeOverlay(layerNodeId);
    res.status(204).send();
  } catch (err) {
    console.error('[deleteOverlay]', err);
    res.status(500).json({ error: (err as Error).message });
  }
}
