import type { Overlay } from '@/domain/overlay'
import type { LayerPinMode, PageSettings, PrototypeState, ScreenTransition, ScrollDirection } from '@/domain/prototype'
import {
    withLayerPinMode,
    findOverlay,
    findScreenTransition,
    getPageSettings,
    pruneDangling,
    removeOverlay,
    removeScreenTransition,
    transitionKindOf,
    upsertOverlay,
    upsertPageSettings,
    upsertScreenTransition,
    withFixedLayer,
    withScrollLayer,
} from '@/domain/prototype'

/*
 * プロトタイプ設定（画面遷移・オーバレイ・スクロール）を編集するユースケース。外部には依存しない。
 * すべて PrototypeState を受け取って新しい PrototypeState を返す純粋関数。
 */

/** ページの表示枠・スクロール方向を変更する */
export function updatePageSettings(
    state: PrototypeState,
    artifactId: string,
    patch: Partial<Omit<PageSettings, 'artifactId'>>,
): { state: PrototypeState; settings: PageSettings } {
    const settings = { ...getPageSettings(state, artifactId), ...patch, artifactId }
    return { state: upsertPageSettings(state, settings), settings }
}

/** レイヤーの「スクロール時に位置を固定」を切り替える */
export function setLayerFixed(
    state: PrototypeState,
    artifactId: string,
    layerNodeId: string,
    fixed: boolean,
): { state: PrototypeState; settings: PageSettings } {
    const settings = withFixedLayer(getPageSettings(state, artifactId), layerNodeId, fixed)
    return { state: upsertPageSettings(state, settings), settings }
}

/**
 * レイヤーのスクロール時の位置を設定する
 * （一緒にスクロール / 常に固定 / 下端・上端に来たらその場で固定）。
 * keepAfterStuck は「端に来たら固定」のとき、一度固定したら外さないか（省くと今の設定のまま）。
 */
export function setLayerPinMode(
    state: PrototypeState,
    artifactId: string,
    layerNodeId: string,
    mode: LayerPinMode,
    keepAfterStuck?: boolean,
): { state: PrototypeState; settings: PageSettings } {
    const settings = withLayerPinMode(getPageSettings(state, artifactId), layerNodeId, mode, keepAfterStuck)
    return { state: upsertPageSettings(state, settings), settings }
}

/** レイヤーを、それだけでスクロールするコンポーネントにする（'none' で外す） */
export function setLayerScroll(
    state: PrototypeState,
    artifactId: string,
    layerNodeId: string,
    direction: ScrollDirection,
): { state: PrototypeState; settings: PageSettings } {
    const settings = withScrollLayer(getPageSettings(state, artifactId), layerNodeId, direction)
    return { state: upsertPageSettings(state, settings), settings }
}

/**
 * レイヤーの画面遷移を設定する（同じレイヤーのオーバレイは外れる）。
 * action に関係のない移動先は null にそろえる。
 */
export function setScreenTransition(
    state: PrototypeState,
    transition: ScreenTransition,
): { state: PrototypeState; transition: ScreenTransition } {
    const normalized: ScreenTransition = {
        ...transition,
        destinationArtifactId: transition.action === 'navigate' ? transition.destinationArtifactId : null,
        destinationLayerNodeId: transition.action === 'scroll_to' ? transition.destinationLayerNodeId : null,
    }
    return { state: upsertScreenTransition(state, normalized), transition: normalized }
}

export function clearScreenTransition(state: PrototypeState, layerNodeId: string): PrototypeState {
    return removeScreenTransition(state, layerNodeId)
}

/** レイヤーのオーバレイを設定する（同じレイヤーの画面遷移は外れる） */
export function setOverlay(state: PrototypeState, overlay: Overlay): PrototypeState {
    return upsertOverlay(state, overlay)
}

export function clearOverlay(state: PrototypeState, layerNodeId: string): PrototypeState {
    return removeOverlay(state, layerNodeId)
}

/** プロトタイプのユースケース一覧 */
export const prototypeUseCases = {
    getPageSettings,
    findScreenTransition,
    findOverlay,
    transitionKindOf,
    updatePageSettings,
    setLayerFixed,
    setLayerPinMode,
    setLayerScroll,
    setScreenTransition,
    clearScreenTransition,
    setOverlay,
    clearOverlay,
    pruneDangling,
}

/** presentation 層はこの型だけに依存する */
export type PrototypeUseCases = typeof prototypeUseCases
