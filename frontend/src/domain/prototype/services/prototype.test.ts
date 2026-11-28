import { describe, expect, it } from 'vitest'

import type { LayerNode } from '@/domain/layerTree'
import { defaultOverlay } from '@/domain/overlay'
import type { PrototypeState, ScreenTransition } from '../entities/Prototype'
import {
    dragAxis,
    findFixedAncestor,
    findInnermostAncestor,
    layerScrollDirection,
    scrollViewportRect,
    withScrollLayer,
    fixedLayerPosition,
    getPageSettings,
    outermostFixedNodeIds,
    popHistory,
    pruneDangling,
    pushHistory,
    resolveViewportSize,
    scrollOverflow,
    startHistory,
    transitionKindOf,
    upsertOverlay,
    upsertScreenTransition,
    withFixedLayer,
    layerPinMode,
    stickyKeepAfterStuck,
    stickyLayerPosition,
    withLayerPinMode,
} from './prototype'

function node(id: string, parentId: string | null): LayerNode {
    return { id, figmaId: id, layer: 'organism', parentId, order: 0, absorbedIds: [], svgId: 'a1' }
}

const EMPTY: PrototypeState = { pageSettings: [], screenTransitions: [], overlays: [] }

function navigate(source: string, dest: string): ScreenTransition {
    return {
        sourceLayerNodeId: source,
        trigger: 'click',
        action: 'navigate',
        destinationArtifactId: dest,
        destinationLayerNodeId: null,
        animation: 'instant',
    }
}

describe('ページ設定', () => {
    it('保存されていないページは縦スクロール・ページと同じ大きさになる', () => {
        const settings = getPageSettings(EMPTY, 'a1')
        expect(settings.scrollDirection).toBe('vertical')
        expect(resolveViewportSize(settings, { width: 375, height: 1200 })).toEqual({ width: 375, height: 1200 })
    })

    it('高さだけ指定すると幅はページの幅を使う', () => {
        const settings = { ...getPageSettings(EMPTY, 'a1'), viewportHeight: 640 }
        expect(resolveViewportSize(settings, { width: 375, height: 1200 })).toEqual({ width: 375, height: 640 })
    })

    it('スクロール方向を overflow に変換する', () => {
        expect(scrollOverflow('vertical')).toEqual({ overflowX: 'hidden', overflowY: 'auto' })
        expect(scrollOverflow('both')).toEqual({ overflowX: 'auto', overflowY: 'auto' })
        expect(scrollOverflow('none')).toEqual({ overflowX: 'hidden', overflowY: 'hidden' })
    })

    it('固定レイヤーの付け外しで重複しない', () => {
        const base = getPageSettings(EMPTY, 'a1')
        const once = withFixedLayer(withFixedLayer(base, 'n1', true), 'n1', true)
        expect(once.fixedLayerNodeIds).toEqual(['n1'])
        expect(withFixedLayer(once, 'n1', false).fixedLayerNodeIds).toEqual([])
    })
})

describe('画面遷移とオーバレイ', () => {
    it('同じレイヤーに付け直すと上書きされる', () => {
        let state = EMPTY
        state = upsertScreenTransition(state, navigate('n1', 'a2'))
        state = upsertScreenTransition(state, navigate('n1', 'a3'))
        expect(state.screenTransitions).toHaveLength(1)
        expect(state.screenTransitions[0].destinationArtifactId).toBe('a3')
    })

    it('1 つのレイヤーには画面遷移かオーバレイのどちらか 1 つ', () => {
        const overlay = defaultOverlay({ id: 'o1', screenArtifactId: 'a1', overlayArtifactId: 'a2', sourceLayerNodeId: 'n1', name: 'O_Menu' })
        let state = upsertScreenTransition(EMPTY, navigate('n1', 'a2'))
        state = upsertOverlay(state, overlay)
        expect(transitionKindOf(state, 'n1')).toBe('overlay')
        expect(state.screenTransitions).toHaveLength(0)
        state = upsertScreenTransition(state, navigate('n1', 'a2'))
        expect(transitionKindOf(state, 'n1')).toBe('screen')
        expect(state.overlays).toHaveLength(0)
        expect(transitionKindOf(state, 'other')).toBeNull()
    })

    it('削除されたページ・レイヤーを参照する設定を取り除く', () => {
        const state: PrototypeState = {
            pageSettings: [
                { artifactId: 'a1', viewportWidth: null, viewportHeight: null, scrollDirection: 'vertical', fixedLayerNodeIds: ['n1', 'gone'], scrollLayers: [{ layerNodeId: 'gone', direction: 'horizontal' }, { layerNodeId: 'n1b', direction: 'both' }], stickyLayers: [{ layerNodeId: 'gone', edge: 'bottom', keepAfterStuck: true }, { layerNodeId: 'n1', edge: 'top', keepAfterStuck: false }] },
                { artifactId: 'a2', viewportWidth: null, viewportHeight: null, scrollDirection: 'vertical', fixedLayerNodeIds: [], scrollLayers: [], stickyLayers: [] },
            ],
            screenTransitions: [navigate('n1', 'a1'), navigate('n1b', 'a2'), navigate('gone', 'a1')],
            overlays: [
                { ...defaultOverlay({ id: 'o1', screenArtifactId: 'a1', overlayArtifactId: 'a3', sourceLayerNodeId: 'n1', name: '' }), closeLayerNodeId: 'gone' },
                defaultOverlay({ id: 'o2', screenArtifactId: 'a1', overlayArtifactId: 'a2', sourceLayerNodeId: 'n1b', name: '' }),
            ],
        }
        const pruned = pruneDangling(state, ['a1', 'a3'], ['n1', 'n1b'])
        expect(pruned.pageSettings.map((s) => s.artifactId)).toEqual(['a1'])
        expect(pruned.pageSettings[0].fixedLayerNodeIds).toEqual(['n1'])
        expect(pruned.pageSettings[0].scrollLayers).toEqual([{ layerNodeId: 'n1b', direction: 'both' }])
        expect(pruned.pageSettings[0].stickyLayers).toEqual([{ layerNodeId: 'n1', edge: 'top', keepAfterStuck: false }])
        expect(pruned.screenTransitions.map((t) => t.sourceLayerNodeId)).toEqual(['n1'])
        // 重ねる UI が消えたオーバレイは消え、消えたレイヤーを × にしていたら自動の × に戻す
        expect(pruned.overlays.map((o) => [o.id, o.closeLayerNodeId])).toEqual([['o1', null]])
    })
})

describe('コンポーネントのスクロール', () => {
    const nodes = [node('page', null), node('carousel', 'page'), node('card', 'carousel'), node('button', 'card')]

    it('向きを付け替え・外す', () => {
        let s = getPageSettings({ pageSettings: [], screenTransitions: [], overlays: [] }, 'a1')
        expect(layerScrollDirection(s, 'carousel')).toBe('none')
        s = withScrollLayer(s, 'carousel', 'horizontal')
        s = withScrollLayer(s, 'carousel', 'both')
        expect(s.scrollLayers).toEqual([{ layerNodeId: 'carousel', direction: 'both' }])
        expect(layerScrollDirection(withScrollLayer(s, 'carousel', 'none'), 'carousel')).toBe('none')
    })

    it('ホットスポットは、いちばん内側のスクロール領域に入る', () => {
        expect(findInnermostAncestor('button', ['carousel', 'card'], nodes)).toBe('card')
        expect(findInnermostAncestor('button', ['carousel'], nodes)).toBe('carousel')
        expect(findInnermostAncestor('page', ['carousel'], nodes)).toBeNull()
    })

    it('見える枠は、クリップの枠（なければ中身）をページの中に収めたもの', () => {
        const page = { width: 402, height: 4751 }
        // カルーセル：中身は x=24〜552 まであるが、ページの幅 402 までしか見えない
        expect(scrollViewportRect({ x: 24, y: 1100, width: 528, height: 500 }, null, page)).toEqual({ x: 24, y: 1100, width: 378, height: 500 })
        // クリップしたフレーム：中身が大きくても、枠はクリップのまま
        expect(scrollViewportRect({ x: 0, y: 0, width: 800, height: 900 }, { x: 10, y: 20, width: 300, height: 200 }, page)).toEqual({ x: 10, y: 20, width: 300, height: 200 })
    })

    it('ドラッグの向き：縦横どちらもなら大きく動かした向き、片方だけなら逆向きはページに渡す', () => {
        expect(dragAxis(2, 1, 'both')).toBeNull()
        expect(dragAxis(20, 5, 'both')).toBe('x')
        expect(dragAxis(3, -20, 'both')).toBe('y')
        expect(dragAxis(20, 5, 'horizontal')).toBe('x')
        expect(dragAxis(2, 30, 'horizontal')).toBe('page')
        expect(dragAxis(30, 2, 'vertical')).toBe('page')
    })
})

describe('固定レイヤー', () => {
    const nodes = [node('page', null), node('header', 'page'), node('logo', 'header'), node('body', 'page')]

    it('祖先が固定されていればその祖先を返す', () => {
        expect(findFixedAncestor('logo', ['header'], nodes)).toBe('header')
        expect(findFixedAncestor('body', ['header'], nodes)).toBeNull()
    })

    it('入れ子になった固定レイヤーは外側だけ残す', () => {
        expect(outermostFixedNodeIds(['logo', 'header'], nodes)).toEqual(['header'])
    })

    it('上半分のレイヤーは上端、下半分のレイヤーは表示枠の下端に固定する', () => {
        const page = { width: 375, height: 2000 }
        const viewport = { width: 375, height: 800 }
        expect(fixedLayerPosition({ x: 0, y: 0, width: 375, height: 60 }, page, viewport)).toEqual({ left: 0, top: 0 })
        expect(fixedLayerPosition({ x: 0, y: 1940, width: 375, height: 60 }, page, viewport)).toEqual({ left: 0, top: 740 })
    })
})

describe('画面遷移の履歴', () => {
    it('移動前のスクロール位置を覚え、戻ると来たときと逆向きのアニメーションになる', () => {
        const pushed = pushHistory(startHistory('a1'), 'a2', 'slide_left', { x: 0, y: 300 })
        expect(pushed.map((h) => h.artifactId)).toEqual(['a1', 'a2'])
        expect(pushed[0].scroll).toEqual({ x: 0, y: 300 })

        const popped = popHistory(pushed, 'instant')
        expect(popped?.history.map((h) => h.artifactId)).toEqual(['a1'])
        expect(popped?.animation).toBe('slide_right')
    })

    it('戻る操作にアニメーションが指定されていればそちらを優先する', () => {
        const pushed = pushHistory(startHistory('a1'), 'a2', 'slide_left', { x: 0, y: 0 })
        expect(popHistory(pushed, 'dissolve')?.animation).toBe('dissolve')
    })

    it('最初のページでは戻れない', () => {
        expect(popHistory(startHistory('a1'), 'instant')).toBeNull()
    })
})

describe('端に来たらその場で止まるレイヤー', () => {
    const empty = () => getPageSettings({ pageSettings: [], screenTransitions: [], overlays: [] }, 'a1')

    it('一緒にスクロール・常に固定・端で固定は、どれか 1 つだけになる', () => {
        let s = withLayerPinMode(empty(), 'cart_button', 'fixed')
        expect(layerPinMode(s, 'cart_button')).toBe('fixed')
        s = withLayerPinMode(s, 'cart_button', 'sticky_bottom')
        expect(layerPinMode(s, 'cart_button')).toBe('sticky_bottom')
        expect(s.fixedLayerNodeIds).toEqual([])
        expect(s.stickyLayers).toEqual([{ layerNodeId: 'cart_button', edge: 'bottom', keepAfterStuck: true }])
        s = withLayerPinMode(s, 'cart_button', 'scroll')
        expect(layerPinMode(s, 'cart_button')).toBe('scroll')
        expect(s.stickyLayers).toEqual([])
    })

    it('「一度固定したら外さない」は、端を変えても引き継ぐ', () => {
        let s = withLayerPinMode(empty(), 'tab', 'sticky_top', false)
        s = withLayerPinMode(s, 'tab', 'sticky_bottom')
        expect(stickyKeepAfterStuck(s, 'tab')).toBe(false)
        expect(stickyKeepAfterStuck(s, 'other')).toBeNull()
    })

    // 表示枠 874px、ボタンの高さ 52px、ページ上の y = 1200 → 下端で止まる位置は 874 - 52 = 822
    const bottomCase = (scrollTop: number, wasStuck: boolean, keepAfterStuck = true) =>
        stickyLayerPosition({
            naturalTop: 1200 - scrollTop,
            height: 52,
            viewportHeight: 874,
            edge: 'bottom',
            insets: { top: 0, bottom: 0 },
            keepAfterStuck,
            wasStuck,
        })

    it('下端: 最初はほかの要素と一緒に動き（表示枠の外）、下端に来たらそこで止まる', () => {
        expect(bottomCase(0, false)).toEqual({ top: 1200, stuck: false })
        expect(bottomCase(300, false)).toEqual({ top: 900, stuck: false })
        expect(bottomCase(378, false)).toEqual({ top: 822, stuck: true })
        // さらに下へスクロールしても下端のまま
        expect(bottomCase(1000, true)).toEqual({ top: 822, stuck: true })
    })

    it('下端: 一度止まったら、上へスクロールで戻っても下端に表示したまま', () => {
        expect(bottomCase(0, true)).toEqual({ top: 822, stuck: true })
    })

    it('下端: 「外す」設定なら、上へ戻ると元の位置に戻る', () => {
        expect(bottomCase(0, true, false)).toEqual({ top: 1200, stuck: false })
    })

    it('下端に固定されたタブバーがあれば、その上で止まる', () => {
        const r = stickyLayerPosition({
            naturalTop: 700, height: 52, viewportHeight: 874, edge: 'bottom',
            insets: { top: 0, bottom: 83 }, keepAfterStuck: true, wasStuck: false,
        })
        expect(r).toEqual({ top: 874 - 83 - 52, stuck: true })
    })

    it('上端: 固定ヘッダーの下に来たらそこで止まり、外す設定なら戻ると離れる', () => {
        const top = (naturalTop: number, wasStuck: boolean) =>
            stickyLayerPosition({
                naturalTop, height: 40, viewportHeight: 874, edge: 'top',
                insets: { top: 98, bottom: 0 }, keepAfterStuck: false, wasStuck,
            })
        expect(top(300, false)).toEqual({ top: 300, stuck: false })
        expect(top(50, false)).toEqual({ top: 98, stuck: true })
        expect(top(120, true)).toEqual({ top: 120, stuck: false })
    })
})
