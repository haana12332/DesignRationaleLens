import type { Overlay, OverlayAppearance, OverlayDismiss, OverlayDismissType } from '../entities/Overlay'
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

/**
 * プレビューで、表示枠のどこにオーバレイを出すか（表示枠の左上からの位置）。
 * ポップアップ・フェードインは中央、スライドインは下から出るので下寄せ。表示枠より大きければ左上に合わせる。
 */
export function previewPlacement(appearance: OverlayAppearance, viewport: Size, size: Size): { left: number; top: number } {
    const left = Math.max(0, (viewport.width - size.width) / 2)
    const top = appearance === 'slide_in'
        ? Math.max(0, viewport.height - size.height)
        : Math.max(0, (viewport.height - size.height) / 2)
    return { left, top }
}
