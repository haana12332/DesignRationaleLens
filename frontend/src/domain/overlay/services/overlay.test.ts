import { describe, expect, it } from 'vitest'

import { emptyPayload, hasContent } from '@/domain/designDecision'
import type { Overlay, OverlayPresetPosition } from '../entities/Overlay'
import {
    defaultOverlay,
    dismissTimeoutMs,
    findOverlayBySource,
    hasDismiss,
    normalizePosition,
    overlaysForScreen,
    positionToManual,
    previewPlacement,
    toggleDismiss,
    validateOverlay,
    withTimeoutMs,
} from './overlay'
import { OVERLAY_RECORD_CHOICE } from './record'

const base = (patch: Partial<Overlay> = {}): Overlay => ({
    ...defaultOverlay({ id: 'o1', screenArtifactId: 'top', overlayArtifactId: 'toast', sourceLayerNodeId: 'btn', name: 'O_Toast' }),
    ...patch,
})

describe('作成と検査', () => {
    it('新しいオーバレイはユーザー操作・フェードイン・背景を押すと閉じる。コンテキストは常に保持', () => {
        const o = base()
        expect(o.trigger.type).toBe('user_action')
        expect(o.appearance).toBe('fade_in')
        expect(o.contextPreserved).toBe(true)
        expect(o.dismiss).toEqual([{ type: 'outside_click' }])
        expect(validateOverlay(o)).toEqual([])
    })

    it('自分の画面に重ねる・ユーザー操作で遷移元がない・秒数が 0・閉じる方法がない', () => {
        expect(validateOverlay(base({ overlayArtifactId: 'top' }))).toContain('same_screen')
        expect(validateOverlay(base({ sourceLayerNodeId: null }))).toContain('source_required')
        // システムイベントなら遷移元は空でもよい
        expect(validateOverlay(base({ sourceLayerNodeId: null, trigger: { type: 'system_event', detail: 'エラー' } }))).toEqual([])
        expect(validateOverlay(base({ dismiss: [{ type: 'timeout', ms: 0 }] }))).toContain('invalid_timeout')
        expect(validateOverlay(base({ dismiss: [] }))).toEqual(['no_dismiss'])
    })
})

describe('消失の条件', () => {
    it('付け外しは重複せず、時間経過 → 背景 → × の順に並ぶ。時間経過は 3 秒から', () => {
        let dismiss = toggleDismiss([{ type: 'outside_click' }], 'close_button', true)
        dismiss = toggleDismiss(dismiss, 'timeout', true)
        dismiss = toggleDismiss(dismiss, 'timeout', true)
        expect(dismiss).toEqual([{ type: 'timeout', ms: 3000 }, { type: 'outside_click' }, { type: 'close_button' }])
        expect(toggleDismiss(dismiss, 'outside_click', false).map((d) => d.type)).toEqual(['timeout', 'close_button'])
    })

    it('秒数を変える・引く', () => {
        const o = base({ dismiss: withTimeoutMs([{ type: 'timeout', ms: 3000 }, { type: 'close_button' }], 1500) })
        expect(dismissTimeoutMs(o)).toBe(1500)
        expect(hasDismiss(o, 'close_button')).toBe(true)
        expect(hasDismiss(o, 'outside_click')).toBe(false)
        expect(dismissTimeoutMs(base())).toBeNull()
    })
})

describe('引き当て', () => {
    const overlays = [base(), base({ id: 'o2', screenArtifactId: 'cart', sourceLayerNodeId: 'menu', overlayArtifactId: 'drawer' })]

    it('画面ごと・遷移元ごと', () => {
        expect(overlaysForScreen(overlays, 'cart').map((o) => o.id)).toEqual(['o2'])
        expect(findOverlayBySource(overlays, 'btn')?.id).toBe('o1')
        expect(findOverlayBySource(overlays, 'nothing')).toBeNull()
    })
})

describe('表示場所', () => {
    const viewport = { width: 375, height: 800 }
    const ui = { width: 275, height: 200 }

    it('選択肢は表示枠の端・中央に合わせる', () => {
        const at = (type: OverlayPresetPosition) => previewPlacement({ type }, viewport, ui)
        expect(at('center')).toEqual({ left: 50, top: 300 })
        expect(at('top_left')).toEqual({ left: 0, top: 0 })
        expect(at('top_center')).toEqual({ left: 50, top: 0 })
        expect(at('top_right')).toEqual({ left: 100, top: 0 })
        expect(at('bottom_left')).toEqual({ left: 0, top: 600 })
        expect(at('bottom_center')).toEqual({ left: 50, top: 600 })
        expect(at('bottom_right')).toEqual({ left: 100, top: 600 })
    })

    it('表示枠より大きければ左上に合わせる。手動は指定した位置そのまま', () => {
        expect(previewPlacement({ type: 'bottom_right' }, viewport, { width: 500, height: 900 })).toEqual({ left: 0, top: 0 })
        expect(previewPlacement({ type: 'manual', x: 24, y: -10 }, viewport, ui)).toEqual({ left: 24, top: -10 })
    })

    it('手動に切り替えると、いま見えている位置を X・Y にする', () => {
        expect(positionToManual({ type: 'bottom_center' }, viewport, ui)).toEqual({ type: 'manual', x: 50, y: 600 })
    })

    it('表示場所がない（以前の）オーバレイは、スライドインなら下中央、ほかは中央', () => {
        expect(normalizePosition(undefined, 'slide_in')).toEqual({ type: 'bottom_center' })
        expect(normalizePosition(null, 'popup')).toEqual({ type: 'center' })
        expect(normalizePosition({ type: 'top_right' }, 'slide_in')).toEqual({ type: 'top_right' })
        expect(normalizePosition({ type: 'manual', x: 5, y: 'x' }, 'fade_in')).toEqual({ type: 'manual', x: 5, y: 0 })
        expect(normalizePosition({ type: 'somewhere' }, 'fade_in')).toEqual({ type: 'center' })
    })
})

describe('設計根拠の記録', () => {
    it('コメントと画像（複数枚）を記録する', () => {
        const spec = OVERLAY_RECORD_CHOICE.spec
        expect(OVERLAY_RECORD_CHOICE.label).toBe('オーバレイ設計')
        expect(emptyPayload(spec)).toEqual({ comment: '', images: [] })
        expect(hasContent(spec, { comment: '', images: [{ dataUrl: 'data:image/jpeg;base64,xx' }, { dataUrl: 'data:image/jpeg;base64,yy' }] })).toBe(true)
    })
})
