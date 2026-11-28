import { Request, Response } from 'express';
import {
  createSession,
  listSessions,
  finishSession,
  submitAttempt,
  getSessionEvents,
  exportAttemptsCsv,
  NotFoundError,
  SubmitAttemptRequest,
} from '../services/experimentService';
import { CreateExperimentSessionRequest, ParticipantProfile } from '../models/experimentSession';
import { OPERATION_EVENT_TYPES, OperationEventInput } from '../models/operationEvent';
import { AttemptMetrics } from '../models/questionAttempt';

const isNonEmptyString = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
const isIsoDate = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v));
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isObjectOrNull = (v: unknown): v is Record<string, unknown> | null =>
  v === null || (typeof v === 'object' && !Array.isArray(v));

function isMetrics(m: unknown): m is AttemptMetrics {
  if (typeof m !== 'object' || m === null) return false;
  const x = m as Record<string, unknown>;
  return (
    isCount(x.scrollCount) && isCount(x.scrollEventCount) && isCount(x.scrollDistance) &&
    isCount(x.panCount) && isCount(x.zoomCount) && isCount(x.clickCount) && isCount(x.selectCount) &&
    typeof x.byRegion === 'object' && x.byRegion !== null
  );
}

function isProfile(p: unknown): p is ParticipantProfile {
  if (typeof p !== 'object' || p === null) return false;
  const x = p as Record<string, unknown>;
  return (
    isNonEmptyString(x.affiliation) &&
    isNonEmptyString(x.grade) &&
    typeof x.hasDesignWorkExperience === 'boolean' &&
    isCount(x.uiDesignYears) && (x.uiDesignYears as number) <= 100
  );
}

function isEvent(e: unknown): e is OperationEventInput {
  if (typeof e !== 'object' || e === null) return false;
  const x = e as Record<string, unknown>;
  return (
    Number.isInteger(x.seq) &&
    (OPERATION_EVENT_TYPES as readonly string[]).includes(x.type as string) &&
    isIsoDate(x.occurredAt) &&
    typeof x.elapsedMs === 'number' && Number.isFinite(x.elapsedMs) &&
    (x.region === null || typeof x.region === 'string') &&
    isObjectOrNull(x.target) && isObjectOrNull(x.detail)
  );
}

function handleError(tag: string, res: Response, err: unknown): void {
  if (err instanceof NotFoundError) {
    res.status(404).json({ error: err.message });
    return;
  }
  console.error(`[${tag}]`, err);
  res.status(500).json({ error: (err as Error).message });
}

export async function createSessionHandler(req: Request, res: Response): Promise<void> {
  const body = req.body as Partial<CreateExperimentSessionRequest>;
  if (!isNonEmptyString(body.participantId)) {
    res.status(400).json({ error: '被験者 ID を入力してください' });
    return;
  }
  if (!isNonEmptyString(body.projectId)) {
    res.status(400).json({ error: 'projectId を指定してください' });
    return;
  }
  if (body.rationaleView !== 'structure' && body.rationaleView !== 'timeline') {
    res.status(400).json({ error: 'rationaleView は structure か timeline で指定してください' });
    return;
  }
  if (!isNonEmptyString(body.taskSetId)) {
    res.status(400).json({ error: 'taskSetId を指定してください' });
    return;
  }
  if (!isNonEmptyString(body.projectName)) {
    res.status(400).json({ error: 'projectName を指定してください' });
    return;
  }
  if (!isProfile(body.profile)) {
    res.status(400).json({ error: '所属・学年・デザイン系の業務経験・UI 設計の経験年数を入力してください' });
    return;
  }
  if (body.startedAt !== undefined && !isIsoDate(body.startedAt)) {
    res.status(400).json({ error: 'startedAt は ISO 形式の日時で指定してください' });
    return;
  }
  try {
    res.status(201).json(
      await createSession({
        participantId: body.participantId,
        projectId: body.projectId,
        rationaleView: body.rationaleView,
        taskSetId: body.taskSetId,
        projectName: body.projectName.trim(),
        profile: {
          affiliation: body.profile.affiliation.trim(),
          grade: body.profile.grade,
          hasDesignWorkExperience: body.profile.hasDesignWorkExperience,
          uiDesignYears: Math.round(body.profile.uiDesignYears * 10) / 10,
        },
        userAgent: typeof body.userAgent === 'string' ? body.userAgent : null,
        viewportW: Number.isFinite(body.viewportW) ? body.viewportW : null,
        viewportH: Number.isFinite(body.viewportH) ? body.viewportH : null,
        startedAt: body.startedAt,
      }),
    );
  } catch (err) {
    handleError('createExperimentSession', res, err);
  }
}

export async function listSessionsHandler(req: Request, res: Response): Promise<void> {
  const projectId = typeof req.query.projectId === 'string' ? req.query.projectId : undefined;
  try {
    res.json(await listSessions(projectId));
  } catch (err) {
    handleError('listExperimentSessions', res, err);
  }
}

export async function finishSessionHandler(req: Request, res: Response): Promise<void> {
  try {
    res.json(await finishSession(req.params.id));
  } catch (err) {
    handleError('finishExperimentSession', res, err);
  }
}

export async function submitAttemptHandler(req: Request, res: Response): Promise<void> {
  const body = req.body as Partial<SubmitAttemptRequest>;
  if (!isNonEmptyString(body.taskId) || !isNonEmptyString(body.questionId)) {
    res.status(400).json({ error: 'taskId と questionId を指定してください' });
    return;
  }
  if (!Number.isInteger(body.questionIndex) || (body.questionIndex as number) < 0) {
    res.status(400).json({ error: 'questionIndex は 0 以上の整数で指定してください' });
    return;
  }
  if (!isIsoDate(body.startedAt) || !isIsoDate(body.submittedAt)) {
    res.status(400).json({ error: 'startedAt と submittedAt は ISO 形式の日時で指定してください' });
    return;
  }
  if (typeof body.questionText !== 'string') {
    res.status(400).json({ error: 'questionText は文字列で指定してください' });
    return;
  }
  if (body.expectedAnswer !== undefined && typeof body.expectedAnswer !== 'string') {
    res.status(400).json({ error: 'expectedAnswer は文字列で指定してください' });
    return;
  }
  if (typeof body.answer !== 'string') {
    res.status(400).json({ error: 'answer は文字列で指定してください' });
    return;
  }
  if (
    body.confidence !== undefined &&
    body.confidence !== null &&
    !(Number.isInteger(body.confidence) && (body.confidence as number) >= 1 && (body.confidence as number) <= 5)
  ) {
    res.status(400).json({ error: 'confidence は 1〜5 の整数で指定してください' });
    return;
  }
  if (!isMetrics(body.metrics)) {
    res.status(400).json({ error: 'metrics の形式が正しくありません' });
    return;
  }
  if (!Array.isArray(body.events) || !body.events.every(isEvent)) {
    res.status(400).json({ error: 'events の形式が正しくありません' });
    return;
  }
  try {
    res.status(201).json(await submitAttempt(req.params.id, body as SubmitAttemptRequest));
  } catch (err) {
    handleError('submitQuestionAttempt', res, err);
  }
}

export async function getSessionEventsHandler(req: Request, res: Response): Promise<void> {
  try {
    res.json(await getSessionEvents(req.params.id));
  } catch (err) {
    handleError('getExperimentEvents', res, err);
  }
}

export async function exportCsvHandler(req: Request, res: Response): Promise<void> {
  const projectId = typeof req.query.projectId === 'string' ? req.query.projectId : undefined;
  try {
    const csv = await exportAttemptsCsv(projectId);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="experiment_attempts.csv"');
    res.send(csv);
  } catch (err) {
    handleError('exportExperimentCsv', res, err);
  }
}
