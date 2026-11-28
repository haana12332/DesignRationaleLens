import { describe, expect, it } from 'vitest'

import {
    emptyPayload,
    findRecordChoice,
    hasContent,
    mainComment,
    normalizePayload,
    titleOf,
    propertyChoices,
    recordableChoices,
    selectablePropertyChoices,
} from './recording'

const codes = (view: Parameters<typeof recordableChoices>[0], place: Parameters<typeof recordableChoices>[1]) =>
    recordableChoices(view, place).map((c) => `${c.code}@${c.target}`)

describe('recordableChoices（層 × 判断型の表）', () => {
    it('ページはオブジェクトの目的・下位オブジェクト・想定デバイスだけ', () => {
        expect(codes('component', 'page')).toEqual([
            'child_composition@component', 'object_purpose@component', 'target_device@component',
        ])
        expect(codes('attribute', 'page')).toEqual([])
    })

    it('原子には下位オブジェクト・配置・データ入力がない', () => {
        const atom = codes('component', 'atom')
        expect(atom).toEqual([
            'object_purpose@component', 'class_or_token_purpose@component', 'class_or_token_reuse@component', 'state@component',
        ])
    })

    it('データ入力は分子だけ、状態は有機体以下', () => {
        expect(codes('component', 'molecule')).toContain('data_input@component')
        expect(codes('component', 'organism')).not.toContain('data_input@component')
        expect(codes('component', 'template')).not.toContain('state@component')
    })

    it('属性（右）はテンプレート以下でトークン目的・静的・動的プロパティ', () => {
        expect(codes('attribute', 'template')).toEqual([
            'static_property@attribute', 'dynamic_property@attribute', 'class_or_token_purpose@attribute', 'class_or_token_reuse@attribute',
        ])
    })

    it('リンクで選べるのはリンクの目的と状態遷移だけ（オーバレイは独立した設計種別）', () => {
        expect(codes('link', 'link')).toEqual(['object_purpose@link', 'state_transition@link'])
    })

    it('既存クラス・トークン使用は、#7 と同じくコンポーネントと属性に採用理由を記録できる', () => {
        for (const view of ['component', 'attribute'] as const) {
            expect(codes(view, 'organism').some((c) => c.startsWith('class_or_token_reuse'))).toBe(true)
        }
        expect(findRecordChoice('class_or_token_reuse', 'component')?.spec.fields[0]).toEqual({ key: 'comment', label: '採用理由', kind: 'text' })
        expect(codes('component', 'page').some((c) => c.startsWith('class_or_token_reuse'))).toBe(false)
    })

    it('同じ判断型でも付け先で呼び方が変わる', () => {
        expect(findRecordChoice('class_or_token_purpose', 'component')?.label).toBe('クラスの目的')
        expect(findRecordChoice('class_or_token_purpose', 'attribute')?.label).toBe('トークンの目的')
    })
})

describe('payload', () => {
    const device = findRecordChoice('target_device', 'component')!.spec
    const children = findRecordChoice('child_composition', 'component')!.spec

    it('項目の種類に合わせた空の値', () => {
        expect(emptyPayload(device)).toEqual({ comment: '', heatmap: null, definition: '', images: [] })
        expect(emptyPayload(children)).toEqual({ todo: [], notTodo: [], images: [] })
    })

    it('空かどうか・メインのコメント・掃除', () => {
        expect(hasContent(children, { todo: ['  '], notTodo: [] })).toBe(false)
        expect(hasContent(children, { todo: ['検索'], notTodo: [] })).toBe(true)
        expect(hasContent(device, { comment: '', heatmap: { dataUrl: 'data:image/jpeg;base64,xx' }, definition: '' })).toBe(true)
        expect(mainComment(device, { comment: 'スマホ前提', heatmap: null, definition: '' })).toBe('スマホ前提')
        expect(normalizePayload(children, { todo: [' 検索 ', ''], notTodo: [] })).toEqual({ todo: ['検索'], notTodo: [], images: [] })
    })

    it('タイトルは利用者が付けたものを使い、なければ判断型の名前。保存前の掃除でも残す', () => {
        expect(titleOf({ comment: '' }, 'クラスの目的')).toBe('クラスの目的')
        expect(titleOf({ title: '  ボタンの共通クラス ' }, 'クラスの目的')).toBe('ボタンの共通クラス')
        expect(normalizePayload(device, { comment: 'a', heatmap: null, definition: '', title: ' 想定はスマホ ', properties: ['x'] })).toEqual({
            comment: 'a', heatmap: null, definition: '', images: [], title: '想定はスマホ', properties: ['x'],
        })
        // 空のタイトルは持たない
        expect(normalizePayload(device, { comment: 'a', heatmap: null, definition: '', title: '  ' })).not.toHaveProperty('title')
    })
})

describe('画像（複数枚）の項目', () => {
    const spec = { places: [], fields: [{ key: 'comment', label: 'コメント', kind: 'text' }, { key: 'images', label: '画像', kind: 'images' }] } as const
    const image = { dataUrl: 'data:image/jpeg;base64,xx' }

    it('空は配列、1 枚でもあれば中身あり、空の画像は保存前に落とす', () => {
        expect(emptyPayload(spec)).toEqual({ comment: '', images: [] })
        expect(hasContent(spec, { comment: '', images: [] })).toBe(false)
        expect(hasContent(spec, { comment: '', images: [image] })).toBe(true)
        expect(normalizePayload(spec, { comment: ' a ', images: [image, { dataUrl: '' }] })).toEqual({ comment: 'a', images: [image] })
    })
})

describe('すべての判断型に画像を付けられる', () => {
    it('どの場所の判断型でも、最後に画像（複数枚）がある', () => {
        const places = ['page', 'template', 'organism', 'molecule', 'atom'] as const
        const choices = [
            ...places.flatMap((p) => [...recordableChoices('component', p), ...recordableChoices('attribute', p)]),
            ...recordableChoices('link', 'link'),
        ]
        expect(choices.length).toBeGreaterThan(0)
        for (const c of choices) {
            expect(c.spec.fields.filter((f) => f.kind === 'images').map((f) => f.key)).toEqual(['images'])
            expect(c.spec.fields.at(-1)?.key).toBe('images')
        }
    })

    it('画像だけでも保存でき、空の画像は空のまま', () => {
        const spec = findRecordChoice('object_purpose', 'component')!.spec
        expect(hasContent(spec, { comment: '', images: [{ dataUrl: 'data:image/jpeg;base64,AA' }] })).toBe(true)
        expect(normalizePayload(spec, { comment: 'a' }).images).toEqual([])
    })
})

describe('propertyChoices', () => {
    it('静的プロパティはノードの種類に合う属性だけ', () => {
        const text = propertyChoices('static_property', 'atom', 'text').map((a) => a.code)
        expect(text).toContain('characters')
        expect(text).not.toContain('corner_radius')
        // padding はページには付かない
        expect(propertyChoices('static_property', 'page', 'frame').map((a) => a.code)).not.toContain('padding')
    })

    it('テンプレート〜原子で、値がなくてもトークンの目的・静的・動的プロパティを選べる', () => {
        const values: Record<string, unknown> = { x: 0, y: 10, fill: [] }
        const valueOf = (c: string) => values[c]
        for (const layer of ['template', 'organism', 'molecule', 'atom'] as const) {
            // 手で決める属性は値が空でも選べる
            expect(selectablePropertyChoices('class_or_token_purpose', layer, 'frame', valueOf).map((a) => a.code)).toEqual(['class_or_token'])
            expect(selectablePropertyChoices('dynamic_property', layer, 'frame', valueOf).map((a) => a.code)).toEqual(
                expect.arrayContaining(['visibility', 'scroll_behavior', 'responsive']),
            )
            // Figma 由来の属性は使われているものだけ（空の塗りは出ない）
            const statics = selectablePropertyChoices('static_property', layer, 'frame', valueOf).map((a) => a.code)
            expect(statics).toEqual(expect.arrayContaining(['x', 'y']))
            expect(statics).not.toContain('fill')
            expect(statics).not.toContain('width')
        }
    })

    it('トークンの目的は class_or_token', () => {
        expect(propertyChoices('class_or_token_purpose', 'molecule', 'frame').map((a) => a.code)).toEqual(['class_or_token'])
    })
})
