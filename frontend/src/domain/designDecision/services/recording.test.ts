import { describe, expect, it } from 'vitest'

import {
    emptyPayload,
    findRecordChoice,
    hasContent,
    mainComment,
    mainTextField,
    normalizePayload,
    titleOf,
    propertyChoices,
    recordableChoices,
    selectablePropertyChoices,
} from './recording'

const codes = (view: Parameters<typeof recordableChoices>[0], place: Parameters<typeof recordableChoices>[1]) =>
    recordableChoices(view, place).map((c) => `${c.code}@${c.target}`)

describe('recordableChoices（層 × 判断型の表。スプレッドシートの「集計表」）', () => {
    it('ページはオブジェクトの作成・担当範囲（左）と、静的プロパティ（右。画面サイズ・想定デバイス）', () => {
        expect(codes('component', 'page')).toEqual(['object_creation@component', 'object_scope@component'])
        expect(codes('attribute', 'page')).toEqual(['static_property@attribute'])
    })

    it('テンプレートには担当範囲がない（作成・クラス・配置）', () => {
        expect(codes('component', 'template')).toEqual([
            'object_creation@component', 'token_class_design@component', 'arrangement@component',
        ])
    })

    it('原子には担当範囲・配置・データ入力がない', () => {
        expect(codes('component', 'atom')).toEqual([
            'object_creation@component', 'token_class_design@component', 'state_design@component',
        ])
    })

    it('データ入力は分子だけ、状態設計は有機体以下', () => {
        expect(codes('component', 'molecule')).toContain('data_input@component')
        expect(codes('component', 'organism')).not.toContain('data_input@component')
        expect(codes('component', 'template')).not.toContain('state_design@component')
    })

    it('属性（右）はテンプレート以下で、デザイントークン・静的・動的プロパティ', () => {
        expect(codes('attribute', 'template')).toEqual([
            'token_class_design@attribute', 'static_property@attribute', 'dynamic_property@attribute',
        ])
    })

    it('リンクで選べるのはリンクの作成と状態遷移だけ（オーバレイは独立した設計種別）', () => {
        expect(codes('link', 'link')).toEqual(['object_creation@link', 'state_transition@link'])
    })

    it('トークン・クラスの設計判断は、クラスを左・デザイントークンを右に記録する', () => {
        expect(codes('component', 'organism')).toContain('token_class_design@component')
        expect(codes('attribute', 'organism')).toContain('token_class_design@attribute')
        expect(codes('component', 'page').some((c) => c.startsWith('token_class_design'))).toBe(false)
        const choice = findRecordChoice('token_class_design', 'component')!
        // 一覧の本文・操作ログのコメントは採用理由に入る
        expect(mainTextField(choice.spec)?.key).toBe('comment')
        expect(mainComment(choice.spec, { definition: 'ボタンの基本形', comment: '既存のボタンを流用した' })).toBe('既存のボタンを流用した')
    })
})

describe('payload', () => {
    const tokenClass = findRecordChoice('token_class_design', 'component')!.spec
    const scope = findRecordChoice('object_scope', 'component')!.spec

    it('項目の種類に合わせた空の値', () => {
        expect(emptyPayload(tokenClass)).toEqual({ images: [], definition: '', comment: '' })
        expect(emptyPayload(scope)).toEqual({ todo: [], notTodo: [], comment: '', images: [] })
    })

    it('空かどうか・メインのコメント・掃除', () => {
        expect(hasContent(scope, { todo: ['  '], notTodo: [], comment: '' })).toBe(false)
        expect(hasContent(scope, { todo: ['検索'], notTodo: [], comment: '' })).toBe(true)
        expect(hasContent(tokenClass, { images: [{ dataUrl: 'data:image/jpeg;base64,xx' }], definition: '', comment: '' })).toBe(true)
        expect(mainComment(scope, { todo: ['検索'], notTodo: [], comment: '要件の範囲だけ' })).toBe('要件の範囲だけ')
        expect(normalizePayload(scope, { todo: [' 検索 ', ''], notTodo: [], comment: ' 理由 ' })).toEqual({
            todo: ['検索'], notTodo: [], comment: '理由', images: [],
        })
    })

    it('タイトルは利用者が付けたものを使い、なければ判断型の名前。保存前の掃除でも残す', () => {
        expect(titleOf({ comment: '' }, 'クラスの設計判断')).toBe('クラスの設計判断')
        expect(titleOf({ title: '  ボタンの共通クラス ' }, 'クラスの設計判断')).toBe('ボタンの共通クラス')
        expect(normalizePayload(tokenClass, { comment: 'a', definition: '', title: ' 共通ボタン ', properties: ['x'] })).toEqual({
            images: [], definition: '', comment: 'a', title: '共通ボタン', properties: ['x'],
        })
        // 空のタイトルは持たない
        expect(normalizePayload(tokenClass, { comment: 'a', definition: '', title: '  ' })).not.toHaveProperty('title')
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
    it('どの場所の判断型でも画像（複数枚）が 1 つある。並び順を決めていない判断型では最後', () => {
        const places = ['page', 'template', 'organism', 'molecule', 'atom'] as const
        const choices = [
            ...places.flatMap((p) => [...recordableChoices('component', p), ...recordableChoices('attribute', p)]),
            ...recordableChoices('link', 'link'),
        ]
        expect(choices.length).toBeGreaterThan(0)
        for (const c of choices) {
            expect(c.spec.fields.filter((f) => f.kind === 'images').map((f) => f.key)).toEqual(['images'])
            // クラス・トークンの採用判断は、画像を先頭に置く（画像・定義・採用理由の順）
            const imagesFirst = c.code === 'token_class_design'
            expect(imagesFirst ? c.spec.fields[0]?.key : c.spec.fields.at(-1)?.key).toBe('images')
        }
    })

    it('画像だけでも保存でき、空の画像は空のまま', () => {
        const spec = findRecordChoice('object_creation', 'component')!.spec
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

    it('テンプレート〜原子で、値がなくてもデザイントークン・静的・動的プロパティを選べる', () => {
        const values: Record<string, unknown> = { x: 0, y: 10, fill: [] }
        const valueOf = (c: string) => values[c]
        for (const layer of ['template', 'organism', 'molecule', 'atom'] as const) {
            // 手で決める属性は値が空でも選べる
            expect(selectablePropertyChoices('token_class_design', layer, 'frame', valueOf).map((a) => a.code)).toEqual(['class_or_token'])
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

    it('トークン・クラスの設計判断のプロパティは class_or_token', () => {
        expect(propertyChoices('token_class_design', 'molecule', 'frame').map((a) => a.code)).toEqual(['class_or_token'])
    })
})
