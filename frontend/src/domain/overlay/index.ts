/** overlay（オーバレイ設計）の窓口。domain/overlay の外からはこのファイル経由でのみ import する */
export type {
    Overlay,
    OverlayAppearance,
    OverlayDismiss,
    OverlayDismissType,
    OverlayPosition,
    OverlayPositionType,
    OverlayPresetPosition,
    OverlayTriggerType,
} from './entities/Overlay'
export {
    APPEARANCE_LABEL,
    CONTEXT_PRESERVED_LABEL,
    DEFAULT_TIMEOUT_MS,
    DISMISS_LABEL,
    POSITION_LABEL,
    TRIGGER_LABEL,
} from './entities/Overlay'
export type { OverlayProblem } from './services/overlay'
export {
    defaultOverlay,
    defaultPosition,
    dismissTimeoutMs,
    findOverlayBySource,
    hasDismiss,
    normalizePosition,
    positionToManual,
    overlaysForScreen,
    previewPlacement,
    toggleDismiss,
    validateOverlay,
    withTimeoutMs,
} from './services/overlay'
export { OVERLAY_DESIGN, OVERLAY_DESIGN_CODE, OVERLAY_RECORD_CHOICE } from './services/record'
