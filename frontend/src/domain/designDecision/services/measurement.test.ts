import { describe, expect, it } from 'vitest'

import { findRecordChoice, normalizePayload } from './recording'
import { formatMeasurement, MEASUREMENTS_KEY, measurementGeometry, measurementsOf, withMeasurements } from './measurement'

const rect = (x: number, y: number, width: number, height: number) => ({ x, y, width, height })

describe('メジャーの位置と値', () => {
    it('終点なし: 起点の幅（横）・高さ（縦）を、要素の中央に測る', () => {
        const g = measurementGeometry(rect(10, 20, 100, 40), null, 'horizontal')
        expect(g).toEqual({ start: { x: 10, y: 40 }, end: { x: 110, y: 40 }, value: 100, guides: [] })
        expect(measurementGeometry(rect(10, 20, 100, 40), null, 'vertical').value).toBe(40)
    })

    it('横に離れている: 向かい合う端どうしの間隔を、縦の重なりの中央に測る', () => {
        // チェックボックス（24〜43）と商品画像（60〜156）。間隔 17
        const g = measurementGeometry(rect(24, 91, 19, 19), rect(60, 24, 96, 128), 'horizontal')
        expect(g.start).toEqual({ x: 43, y: 100.5 })
        expect(g.end).toEqual({ x: 60, y: 100.5 })
        expect(g.value).toBe(17)
        expect(g.guides).toEqual([])
    })

    it('終点が起点より前（左・上）にあっても、間隔は正の値', () => {
        expect(measurementGeometry(rect(60, 24, 96, 128), rect(24, 91, 19, 19), 'horizontal').value).toBe(17)
    })

    it('縦に離れていて横に重ならない: 起点の中央に線を通し、終点には補助線を引く', () => {
        const g = measurementGeometry(rect(0, 0, 50, 20), rect(100, 60, 50, 20), 'vertical')
        expect(g.start).toEqual({ x: 25, y: 20 })
        expect(g.end).toEqual({ x: 25, y: 60 })
        expect(g.value).toBe(40)
        // 終点（x 100〜150）は線（x = 25）の外にあるので、終点の左端から線まで補助線
        expect(g.guides).toEqual([{ from: { x: 100, y: 60 }, to: { x: 25, y: 60 } }])
    })

    it('内側にある: 左端どうしの距離（内側の余白）', () => {
        // 画面（0〜402）の中のチェックボックス（24〜43）。左の余白 24
        const g = measurementGeometry(rect(24, 91, 19, 19), rect(0, 0, 402, 200), 'horizontal')
        expect(g.value).toBe(24)
        expect(g.start.x).toBe(0)
        expect(g.end.x).toBe(24)
    })

    it('左端がそろっているときは、右端どうしの距離', () => {
        const g = measurementGeometry(rect(0, 0, 100, 20), rect(0, 30, 160, 20), 'horizontal')
        expect(g.value).toBe(60)
        expect([g.start.x, g.end.x]).toEqual([100, 160])
    })

    it('値の表示は小数 1 桁まで', () => {
        expect(formatMeasurement(17)).toBe('17')
        expect(formatMeasurement(12.345)).toBe('12.3')
    })
})

describe('メジャーの保存', () => {
    const m = { id: 'm1', fromLayerNodeId: 'checkbox', toLayerNodeId: 'image', axis: 'horizontal' as const }

    it('payload に入れる・外す', () => {
        const withOne = withMeasurements({ comment: 'x' }, [m])
        expect(measurementsOf(withOne)).toEqual([m])
        expect(MEASUREMENTS_KEY in withMeasurements(withOne, [])).toBe(false)
    })

    it('形の違うものは捨て、同じレイヤー同士は大きさとして扱う', () => {
        const payload = {
            measurements: [m, { id: 'bad' }, { id: 'm2', fromLayerNodeId: 'a', toLayerNodeId: 'a', axis: 'vertical' }],
        }
        expect(measurementsOf(payload)).toEqual([m, { id: 'm2', fromLayerNodeId: 'a', toLayerNodeId: null, axis: 'vertical' }])
    })

    it('保存の前の整形（normalizePayload）でメジャーが消えない', () => {
        const choice = findRecordChoice('arrangement', 'attribute') ?? findRecordChoice('object_creation', 'component')!
        const payload = withMeasurements({ comment: '余白をそろえた' }, [m])
        expect(measurementsOf(normalizePayload(choice.spec, payload))).toEqual([m])
    })
})
