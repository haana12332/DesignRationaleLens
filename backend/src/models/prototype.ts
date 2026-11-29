import { supabase } from '../config/supabase';

// ----------------------------------------------------------------
// 型定義
// ----------------------------------------------------------------
export type ScrollDirection = 'none' | 'vertical' | 'horizontal' | 'both';
export type ScreenTransitionAction = 'navigate' | 'back' | 'scroll_to';
export type TransitionAnimation = 'instant' | 'dissolve' | 'slide_left' | 'slide_right';

export type OverlayTriggerType = 'user_action' | 'system_event';
export type OverlayAppearance = 'fade_in' | 'slide_in' | 'popup';
export type OverlayDismiss = { type: 'timeout'; ms: number } | { type: 'outside_click' } | { type: 'close_button' };

export const SCROLL_DIRECTIONS: readonly ScrollDirection[] = ['none', 'vertical', 'horizontal', 'both'];
export const SCREEN_TRANSITION_ACTIONS: readonly ScreenTransitionAction[] = ['navigate', 'back', 'scroll_to'];
export const TRANSITION_ANIMATIONS: readonly TransitionAnimation[] = ['instant', 'dissolve', 'slide_left', 'slide_right'];
export const OVERLAY_TRIGGER_TYPES: readonly OverlayTriggerType[] = ['user_action', 'system_event'];
export const OVERLAY_APPEARANCES: readonly OverlayAppearance[] = ['fade_in', 'slide_in', 'popup'];

/** 表示場所（Figma のオーバレイの位置と同じ選択肢＋手動）。手動は表示枠の左上からの位置（px） */
export type OverlayPositionType =
  | 'center' | 'top_left' | 'top_center' | 'top_right' | 'bottom_left' | 'bottom_center' | 'bottom_right' | 'manual';
export type OverlayPosition =
  | { type: Exclude<OverlayPositionType, 'manual'> }
  | { type: 'manual'; x: number; y: number };
export const OVERLAY_POSITION_TYPES: readonly OverlayPositionType[] = [
  'center', 'top_left', 'top_center', 'top_right', 'bottom_left', 'bottom_center', 'bottom_right', 'manual',
];

/** それだけでスクロールするコンポーネント（カルーセルなど） */
export interface ScrollLayerData {
  layerNodeId: string;
  direction: Exclude<ScrollDirection, 'none'>;
}

/** 表示枠の端に来たらその場で止まるレイヤー（021） */
export interface StickyLayerData {
  layerNodeId: string;
  edge: 'top' | 'bottom';
  keepAfterStuck: boolean;
}

export interface PageSettingsData {
  artifactId: string;
  viewportWidth: number | null;
  viewportHeight: number | null;
  scrollDirection: ScrollDirection;
  fixedLayerNodeIds: string[];
  scrollLayers: ScrollLayerData[];
  stickyLayers: StickyLayerData[];
}

/** 画面遷移（レイヤーをクリックしたときの動作） */
export interface ScreenTransitionData {
  id: string;
  sourceLayerNodeId: string;
  trigger: 'click';
  action: ScreenTransitionAction;
  destinationArtifactId: string | null;
  destinationLayerNodeId: string | null;
  animation: TransitionAnimation;
}

/** オーバレイ設計（元の画面を残したまま、上に一時的なレイヤーを重ねる） */
export interface OverlayData {
  id: string;
  name: string;
  screenArtifactId: string;
  overlayArtifactId: string;
  sourceLayerNodeId: string | null;
  trigger: { type: OverlayTriggerType; detail: string };
  appearance: OverlayAppearance;
  contextPreserved: true;
  dismiss: OverlayDismiss[];
  position: OverlayPosition;
  closeLayerNodeId: string | null;
}

export interface PrototypeResponse {
  pageSettings: PageSettingsData[];
  screenTransitions: ScreenTransitionData[];
  overlays: OverlayData[];
}

export interface UpsertPageSettingsRequest {
  projectId: string;
  viewportWidth: number | null;
  viewportHeight: number | null;
  scrollDirection: ScrollDirection;
  fixedLayerNodeIds: string[];
  scrollLayers: ScrollLayerData[];
  stickyLayers: StickyLayerData[];
}

export interface UpsertScreenTransitionRequest {
  projectId: string;
  action: ScreenTransitionAction;
  destinationArtifactId: string | null;
  destinationLayerNodeId: string | null;
  animation: TransitionAnimation;
}

export interface UpsertOverlayRequest {
  projectId: string;
  /** 新しく作るときの id（画面側で付けたもの）。なければ DB が付ける。既にあるオーバレイの id は変えない */
  id?: string;
  name: string;
  screenArtifactId: string;
  overlayArtifactId: string;
  trigger: { type: OverlayTriggerType; detail: string };
  appearance: OverlayAppearance;
  dismiss: OverlayDismiss[];
  /** 省略したら、出現の種類に合わせた既定の場所（スライドインは下中央、ほかは中央） */
  position?: OverlayPosition;
  closeLayerNodeId: string | null;
}

// ----------------------------------------------------------------
// DB 行 → レスポンス型
// ----------------------------------------------------------------
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toPageSettings(row: any): PageSettingsData {
  return {
    artifactId: row.gui_artifact_id,
    viewportWidth: row.viewport_width ?? null,
    viewportHeight: row.viewport_height ?? null,
    scrollDirection: row.scroll_direction,
    fixedLayerNodeIds: row.fixed_layer_node_ids ?? [],
    // 013 を実行する前の DB には列がない
    scrollLayers: Array.isArray(row.scroll_layers) ? row.scroll_layers : [],
    // 021 を実行する前の DB には列がない
    stickyLayers: Array.isArray(row.sticky_layers) ? row.sticky_layers : [],
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toScreenTransition(row: any): ScreenTransitionData {
  return {
    id: row.id,
    sourceLayerNodeId: row.source_layer_node_id,
    trigger: row.trigger,
    action: row.action,
    destinationArtifactId: row.destination_artifact_id ?? null,
    destinationLayerNodeId: row.destination_layer_node_id ?? null,
    animation: row.animation,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toOverlay(row: any): OverlayData {
  return {
    id: row.id,
    name: row.name ?? '',
    screenArtifactId: row.screen_artifact_id,
    overlayArtifactId: row.overlay_artifact_id,
    sourceLayerNodeId: row.source_layer_node_id ?? null,
    trigger: { type: row.trigger_type, detail: row.trigger_detail ?? '' },
    appearance: row.appearance,
    contextPreserved: true,
    dismiss: Array.isArray(row.dismiss) ? row.dismiss : [],
    position:
      row.position_type === 'manual'
        ? { type: 'manual', x: Number(row.position_x ?? 0), y: Number(row.position_y ?? 0) }
        : { type: row.position_type ?? (row.appearance === 'slide_in' ? 'bottom_center' : 'center') },
    closeLayerNodeId: row.close_layer_node_id ?? null,
  };
}

/** 保存する表示場所。省略したら出現の種類に合わせた既定の場所 */
function positionColumns(position: OverlayPosition | undefined, appearance: OverlayAppearance) {
  const p = position ?? { type: appearance === 'slide_in' ? 'bottom_center' : 'center' };
  return p.type === 'manual'
    ? { position_type: 'manual', position_x: p.x, position_y: p.y }
    : { position_type: p.type, position_x: 0, position_y: 0 };
}

const SCREEN_TRANSITION_COLUMNS =
  'id, source_layer_node_id, trigger, action, destination_artifact_id, destination_layer_node_id, animation';
const OVERLAY_COLUMNS =
  'id, name, screen_artifact_id, overlay_artifact_id, source_layer_node_id, trigger_type, trigger_detail, appearance, dismiss, ' +
  'position_type, position_x, position_y, close_layer_node_id';

// ----------------------------------------------------------------
// クエリ
// ----------------------------------------------------------------
export async function selectPageSettingsByProjectId(projectId: string): Promise<PageSettingsData[]> {
  const { data, error } = await supabase
    .from('prototype_page_settings')
    // 013（scroll_layers）を実行する前の DB でも読めるように、列を指定しない
    .select('*')
    .eq('project_id', projectId);

  if (error) throw new Error(error.message);
  return (data ?? []).map(toPageSettings);
}

export async function selectScreenTransitionsByProjectId(projectId: string): Promise<ScreenTransitionData[]> {
  const { data, error } = await supabase
    .from('screen_transitions')
    .select(SCREEN_TRANSITION_COLUMNS)
    .eq('project_id', projectId)
    .order('created_at', { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []).map(toScreenTransition);
}

export async function selectOverlaysByProjectId(projectId: string): Promise<OverlayData[]> {
  const { data, error } = await supabase
    .from('overlays')
    .select(OVERLAY_COLUMNS)
    .eq('project_id', projectId)
    .order('created_at', { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []).map(toOverlay);
}

export async function upsertPageSettings(
  artifactId: string,
  input: UpsertPageSettingsRequest,
): Promise<PageSettingsData> {
  const { data, error } = await supabase
    .from('prototype_page_settings')
    .upsert(
      {
        gui_artifact_id: artifactId,
        project_id: input.projectId,
        viewport_width: input.viewportWidth,
        viewport_height: input.viewportHeight,
        scroll_direction: input.scrollDirection,
        fixed_layer_node_ids: input.fixedLayerNodeIds,
        scroll_layers: input.scrollLayers,
        // 021 を実行する前の DB でも、端で止まるレイヤーがなければ保存できるようにする
        ...(input.stickyLayers.length > 0 ? { sticky_layers: input.stickyLayers } : {}),
      },
      { onConflict: 'gui_artifact_id' },
    )
    .select('*')
    .single();

  if (error || !data) throw new Error(error?.message ?? 'ページ設定の保存に失敗しました');
  return toPageSettings(data);
}

export async function upsertScreenTransition(
  sourceLayerNodeId: string,
  input: UpsertScreenTransitionRequest,
): Promise<ScreenTransitionData> {
  const { data, error } = await supabase
    .from('screen_transitions')
    .upsert(
      {
        project_id: input.projectId,
        source_layer_node_id: sourceLayerNodeId,
        trigger: 'click',
        action: input.action,
        destination_artifact_id: input.destinationArtifactId,
        destination_layer_node_id: input.destinationLayerNodeId,
        animation: input.animation,
      },
      { onConflict: 'source_layer_node_id' },
    )
    .select(SCREEN_TRANSITION_COLUMNS)
    .single();

  if (error || !data) throw new Error(error?.message ?? '画面遷移の保存に失敗しました');
  return toScreenTransition(data);
}

export async function deleteScreenTransitionBySource(sourceLayerNodeId: string): Promise<void> {
  const { error } = await supabase.from('screen_transitions').delete().eq('source_layer_node_id', sourceLayerNodeId);
  if (error) throw new Error(error.message);
}

/** 遷移元レイヤーのオーバレイ。なければ null */
export async function selectOverlayBySource(sourceLayerNodeId: string): Promise<OverlayData | null> {
  const { data, error } = await supabase
    .from('overlays')
    .select(OVERLAY_COLUMNS)
    .eq('source_layer_node_id', sourceLayerNodeId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data ? toOverlay(data) : null;
}

function overlayRow(sourceLayerNodeId: string, input: UpsertOverlayRequest) {
  return {
    project_id: input.projectId,
    name: input.name,
    screen_artifact_id: input.screenArtifactId,
    overlay_artifact_id: input.overlayArtifactId,
    source_layer_node_id: sourceLayerNodeId,
    trigger_type: input.trigger.type,
    trigger_detail: input.trigger.detail,
    appearance: input.appearance,
    context_preserved: true,
    dismiss: input.dismiss,
    ...positionColumns(input.position, input.appearance),
    close_layer_node_id: input.closeLayerNodeId,
  };
}

/**
 * 遷移元レイヤーのオーバレイを保存する。
 * source_layer_node_id の一意制約は部分インデックス（NULL を除く）なので upsert の onConflict に使えず、
 * あれば更新・なければ作成にする。作成したときは true を返す。
 */
export async function upsertOverlayBySource(
  sourceLayerNodeId: string,
  input: UpsertOverlayRequest,
): Promise<{ overlay: OverlayData; created: boolean }> {
  const existing = await selectOverlayBySource(sourceLayerNodeId);
  const row = overlayRow(sourceLayerNodeId, input);
  // 新しく作るときは、画面側で付けた id をそのまま使う（設計根拠をすぐ付けられるように）
  const insertRow: Record<string, unknown> = input.id ? { ...row, id: input.id } : row;
  const query = existing
    ? supabase.from('overlays').update(row).eq('id', existing.id)
    : supabase.from('overlays').insert(insertRow);
  const { data, error } = await query.select(OVERLAY_COLUMNS).single();

  if (error || !data) throw new Error(error?.message ?? 'オーバレイの保存に失敗しました');
  return { overlay: toOverlay(data), created: !existing };
}

export async function deleteOverlayBySource(sourceLayerNodeId: string): Promise<void> {
  const { error } = await supabase.from('overlays').delete().eq('source_layer_node_id', sourceLayerNodeId);
  if (error) throw new Error(error.message);
}

/**
 * 以前の判断型 #9（011 で determine_type = 'overlay' に移したもの）は遷移元ノードに付いている。
 * そのノードにオーバレイを作ったら、オーバレイの設計根拠として付け替える。
 */
export async function adoptLegacyOverlayRationales(sourceLayerNodeId: string, overlayId: string): Promise<void> {
  const { error } = await supabase
    .from('rationale_comments')
    .update({ overlay_id: overlayId, layer_node_id: null })
    .eq('layer_node_id', sourceLayerNodeId)
    .eq('determine_type', 'overlay');

  if (error) throw new Error(error.message);
}
