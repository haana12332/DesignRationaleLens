import type { Overlay, OverlayAppearance, OverlayDismiss, OverlayDismissType, OverlayPosition, OverlayPresetPosition } from '../entities/Overlay'
import { DEFAULT_TIMEOUT_MS } from '../entities/Overlay'

type Size = { width: number; height: number }

// ----------------------------------------------------------------
// 作成・検査
// ----------------------------------------------------------------

/** 遷移元コンポーネントに新しく付けるオーバレイ（ユーザー操作・フェードイン・背景を押すと閉じる） */
export function defaultOverlay(input: {
    id: string
    screenArtifactId: string
    overlayArtifactId: string
    sourceLayerNodeId: string | null
    name: string
}): Overlay {
    return {
        ...input,
        trigger: { type: 'user_action', detail: '' },
        appearance: 'fade_in',
        contextPreserved: true,
        dismiss: [{ type: 'outside_click' }],
        position: { type: 'center' },
        closeLayerNodeId: null,
    }
}

export type OverlayProblem =
    | 'same_screen'      // 自分の画面に重ねている
    | 'source_required'  // ユーザー操作なのに遷移元がない
    | 'invalid_timeout'  // 時間経過の秒数が正でない
    | 'duplicate_dismiss'
    | 'no_dismiss'       // 閉じる方法がない（プレビューで閉じられない）

/** 保存できない・気をつけたほうがよい点 */
export function validateOverlay(overlay: Overlay): OverlayProblem[] {
    const problems: OverlayProblem[] = []
    if (overlay.screenArtifactId === overlay.overlayArtifactId) problems.push('same_screen')
    if (overlay.trigger.type === 'user_action' && !overlay.sourceLayerNodeId) problems.push('source_required')
    const types = overlay.dismiss.map((d) => d.type)
    if (new Set(types).size !== types.length) problems.push('duplicate_dismiss')
    if (overlay.dismiss.some((d) => d.type === 'timeout' && !(Number.isFinite(d.ms) && d.ms > 0))) problems.push('invalid_timeout')
    if (overlay.dismiss.length === 0) problems.push('no_dismiss')
    return problems
}

// ----------------------------------------------------------------
// 消失の条件
// ----------------------------------------------------------------

export function hasDismiss(overlay: Pick<Overlay, 'dismiss'>, type: OverlayDismissType): boolean {
    return overlay.dismiss.some((d) => d.type === type)
}

/** 時間経過で閉じるまでの ms。時間経過で閉じないなら null */
export function dismissTimeoutMs(overlay: Pick<Overlay, 'dismiss'>): number | null {
    const timeout = overlay.dismiss.find((d) => d.type === 'timeout')
    return timeout && timeout.type === 'timeout' ? timeout.ms : null
}

/** 消失の条件を付け外しした後の一覧（並びは 時間経過 → 背景 → × に揃える） */
export function toggleDismiss(dismiss: readonly OverlayDismiss[], type: OverlayDismissType, on: boolean): OverlayDismiss[] {
    const rest = dismiss.filter((d) => d.type !== type)
    if (!on) return rest
    const added: OverlayDismiss = type === 'timeout' ? { type, ms: DEFAULT_TIMEOUT_MS } : { type }
    const order: OverlayDismissType[] = ['timeout', 'outside_click', 'close_button']
    return [...rest, added].sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type))
}

/** 時間経過の秒数を変える */
export function withTimeoutMs(dismiss: readonly OverlayDismiss[], ms: number): OverlayDismiss[] {
    return dismiss.map((d) => (d.type === 'timeout' ? { type: 'timeout', ms } : d))
}

// ----------------------------------------------------------------
// 引き当て
// ----------------------------------------------------------------

/** その画面に重ねるオーバレイ */
export function overlaysForScreen(overlays: readonly Overlay[], screenArtifactId: string): Overlay[] {
    return overlays.filter((o) => o.screenArtifactId === screenArtifactId)
}

/** 遷移元コンポーネントのオーバレイ（1 つのレイヤーに 1 つ） */
export function findOverlayBySource(overlays: readonly Overlay[], sourceLayerNodeId: string): Overlay | null {
    return overlays.find((o) => o.sourceLayerNodeId === sourceLayerNodeId) ?? null
}

// ----------------------------------------------------------------
// 配置
// ----------------------------------------------------------------

const PRESET_POSITIONS: readonly OverlayPresetPosition[] = [
    'center', 'top_left', 'top_center', 'top_right', 'bottom_left', 'bottom_center', 'bottom_right',
]

/** 表示場所を決めていない（以前の）オーバレイの表示場所。スライドインは下から出るので下中央、ほかは中央 */
export function defaultPosition(appearance: OverlayAppearance): OverlayPosition {
    return { type: appearance === 'slide_in' ? 'bottom_center' : 'center' }
}

/** 保存されていた値を表示場所にする。形が違えば、出現の種類に合わせた既定の場所 */
export function normalizePosition(value: unknown, appearance: OverlayAppearance): OverlayPosition {
    const v = value as { type?: unknown; x?: unknown; y?: unknown } | null | undefined
    if (v && v.type === 'manual') {
        const num = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? n : 0)
        return { type: 'manual', x: num(v.x), y: num(v.y) }
    }
    if (v && (PRESET_POSITIONS as readonly unknown[]).includes(v.type)) return { type: v.type as OverlayPresetPosition }
    return defaultPosition(appearance)
}

/**
 * プレビューで、表示枠のどこにオーバレイを出すか（表示枠の左上からの位置）。
 * - 選択肢（中央・左上 …）は、表示枠の端・中央に合わせる。表示枠より大きければ左上に合わせる
 * - 手動は、指定した位置そのまま（表示枠からはみ出してもよい）
 */
export function previewPlacement(position: OverlayPosition, viewport: Size, size: Size): { left: number; top: number } {
    if (position.type === 'manual') return { left: position.x, top: position.y }
    const free = { x: Math.max(0, viewport.width - size.width), y: Math.max(0, viewport.height - size.height) }
    const [vertical, horizontal] = position.type === 'center' ? ['center', 'center'] : position.type.split('_')
    const left = horizontal === 'left' ? 0 : horizontal === 'right' ? free.x : free.x / 2
    const top = vertical === 'top' ? 0 : vertical === 'bottom' ? free.y : free.y / 2
    return { left, top }
}

/** 選択肢の場所を、手動の X・Y にしたときの値（手動に切り替えたとき、見た目の位置を保つ） */
export function positionToManual(position: OverlayPosition, viewport: Size, size: Size): { type: 'manual'; x: number; y: number } {
    const { left, top } = previewPlacement(position, viewport, size)
    return { type: 'manual', x: Math.round(left), y: Math.round(top) }
}
