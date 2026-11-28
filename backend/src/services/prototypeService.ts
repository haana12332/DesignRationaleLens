import {
  adoptLegacyOverlayRationales,
  deleteOverlayBySource,
  deleteScreenTransitionBySource,
  OverlayData,
  PageSettingsData,
  PrototypeResponse,
  ScreenTransitionData,
  selectOverlaysByProjectId,
  selectPageSettingsByProjectId,
  selectScreenTransitionsByProjectId,
  upsertOverlayBySource,
  upsertPageSettings,
  upsertScreenTransition,
  UpsertOverlayRequest,
  UpsertPageSettingsRequest,
  UpsertScreenTransitionRequest,
} from '../models/prototype';

/** プロジェクトのプロトタイプ設定（ページ設定・画面遷移・オーバレイ）をまとめて取得する */
export async function getPrototype(projectId: string): Promise<PrototypeResponse> {
  const [pageSettings, screenTransitions, overlays] = await Promise.all([
    selectPageSettingsByProjectId(projectId),
    selectScreenTransitionsByProjectId(projectId),
    selectOverlaysByProjectId(projectId),
  ]);
  return { pageSettings, screenTransitions, overlays };
}

export async function savePageSettings(
  artifactId: string,
  input: UpsertPageSettingsRequest,
): Promise<PageSettingsData> {
  return upsertPageSettings(artifactId, input);
}

/**
 * 画面遷移を保存する。
 * action に関係のない移動先はここで null にそろえる（DB に不整合な組み合わせを残さない）。
 * 1 つのレイヤーの動作は 1 つなので、同じレイヤーのオーバレイは消す。
 */
export async function saveScreenTransition(
  sourceLayerNodeId: string,
  input: UpsertScreenTransitionRequest,
): Promise<ScreenTransitionData> {
  await deleteOverlayBySource(sourceLayerNodeId);
  return upsertScreenTransition(sourceLayerNodeId, {
    ...input,
    destinationArtifactId: input.action === 'navigate' ? input.destinationArtifactId : null,
    destinationLayerNodeId: input.action === 'scroll_to' ? input.destinationLayerNodeId : null,
  });
}

export async function removeScreenTransition(sourceLayerNodeId: string): Promise<void> {
  await deleteScreenTransitionBySource(sourceLayerNodeId);
}

/**
 * オーバレイを保存する。同じレイヤーの画面遷移は消す。
 * 時間経過でないときは秒数を持たないよう、消失の条件を整える。
 * 以前の判断型 #9 の設計根拠が遷移元ノードに残っていれば、このオーバレイに付け替える。
 */
export async function saveOverlay(sourceLayerNodeId: string, input: UpsertOverlayRequest): Promise<OverlayData> {
  await deleteScreenTransitionBySource(sourceLayerNodeId);
  const dismiss = input.dismiss.map((d) => (d.type === 'timeout' ? { type: 'timeout' as const, ms: Math.round(d.ms) } : { type: d.type }));
  const { overlay } = await upsertOverlayBySource(sourceLayerNodeId, { ...input, dismiss });
  await adoptLegacyOverlayRationales(sourceLayerNodeId, overlay.id);
  return overlay;
}

export async function removeOverlay(sourceLayerNodeId: string): Promise<void> {
  await deleteOverlayBySource(sourceLayerNodeId);
}
