import { describe, expect, it } from 'vitest'

import type { LayerNode } from '@/domain/layerTree'

import { findRecordChoice } from './recording'
import { autoTargetForImport, choiceKey, commentOf, linkableChoices, payloadForChoice, specForCode } from './timelineLink'

const node = (id: string, figmaId: string, layer: LayerNode['layer'], svgId = 'cart'): LayerNode => ({
    id, figmaId, layer, parentId: null, order: 0, absorbedIds: [], svgId,
})

describe('要素で選べる判断型と付け先', () => {
    it('原子: コンポーネントの判断型と、プロパティがある属性の判断型。遷移がなければリンクはない', () => {
        const keys = linkableChoices('atom', { hasTransition: false, hasPropertyOptions: (c) => c === 'static_property' }).map(choiceKey)
        expect(keys).toContain('component:object_creation')
        expect(keys).toContain('component:token_class_design')
        expect(keys).toContain('attribute:static_property')
        expect(keys).not.toContain('attribute:dynamic_property')
        expect(keys).not.toContain('component:arrangement')
        expect(keys.some((k) => k.startsWith('link:'))).toBe(false)
    })

    it('画面遷移がある要素では、リンクの判断型（状態遷移）も選べる', () => {
        const keys = linkableChoices('molecule', { hasTransition: true, hasPropertyOptions: () => false }).map(choiceKey)
        expect(keys).toContain('link:state_transition')
    })
})

describe('記録項目の形に合わせる', () => {
    it('コメントは先頭の文章項目に、タイトルは title に入る。画像などは残す', () => {
        const spec = findRecordChoice('token_class_design', 'component')!.spec
        const { payload, content } = payloadForChoice(spec, {
            comment: ' 同じ画面でも使っているチェックボックスを選んだ ',
            title: '格納先: EC → O_cart_item',
            existing: { snapshots: [{ dataUrl: 'data:x' }], targetLayer: 'atom' },
        })
        expect(payload).toEqual({
            snapshots: [{ dataUrl: 'data:x' }],
            targetLayer: 'atom',
            comment: '同じ画面でも使っているチェックボックスを選んだ',
            title: '格納先: EC → O_cart_item',
        })
        expect(content).toBe('同じ画面でも使っているチェックボックスを選んだ')
    })

    it('オブジェクトの担当範囲は、コメントを担当範囲の理由（メインの文章項目）に入れる', () => {
        const spec = findRecordChoice('object_scope', 'component')!.spec
        const { payload } = payloadForChoice(spec, { comment: '要件のチェックボックスだけを扱う' })
        expect(payload.comment).toBe('要件のチェックボックスだけを扱う')
        expect(payload.todo).toBeUndefined()
        expect(commentOf(spec, payload, '')).toBe('要件のチェックボックスだけを扱う')
    })

    it('文章項目がない判断型は、最初のリストに 1 行ずつ入れる', () => {
        const spec = { places: [], fields: [{ key: 'todo', label: 'やること', kind: 'list' }] } as const
        const { payload } = payloadForChoice(spec, { comment: 'チェックボックスを足す\n数量は残す' })
        expect(payload.todo).toEqual(['チェックボックスを足す', '数量は残す'])
    })

    it('タイトルを空にすると消える（判断型の名前で表示する）', () => {
        const { payload } = payloadForChoice(specForCode('state_design'), { comment: 'x', title: '  ', existing: { title: '古い' } })
        expect('title' in payload).toBe(false)
    })
})

describe('取り込み時の自動の紐づけ', () => {
    const nodes = [
        node('n1', 'A_checkbox', 'atom'),
        node('n2', 'A_product_name', 'atom', 'home'),
        node('n3', 'A_product_name', 'atom', 'cart'),
        node('n4', 'M_button_primary', 'molecule', 'detail'),
        node('n5', 'P_cart', 'page'),
    ]

    it('名前が 1 つだけ一致し、その層のコンポーネントに付けられる → コンポーネント', () => {
        expect(autoTargetForImport('A_checkbox', 'token_class_design', nodes, new Set())).toMatchObject({
            status: 'linked',
            target: { kind: 'component', layerNodeId: 'n1' },
        })
    })

    it('同じ名前の要素が複数 → 未紐づけ', () => {
        expect(autoTargetForImport('A_product_name', 'object_creation', nodes, new Set()).status).toBe('ambiguous')
    })

    it('名前が見つからない → 未紐づけ', () => {
        expect(autoTargetForImport('(unknown)', 'object_creation', nodes, new Set()).status).toBe('not_found')
    })

    it('属性にだけ付ける判断型・層が合わない → 未紐づけ（研究者がプロパティ・要素を選ぶ）', () => {
        expect(autoTargetForImport('A_checkbox', 'static_property', nodes, new Set()).status).toBe('unsupported')
        // 状態設計はページには付けられない
        expect(autoTargetForImport('P_cart', 'state_design', nodes, new Set()).status).toBe('unsupported')
    })

    it('リンクにだけ付ける判断型は、画面遷移があればリンクに付ける', () => {
        expect(autoTargetForImport('M_button_primary', 'state_transition', nodes, new Set()).status).toBe('unsupported')
        expect(autoTargetForImport('M_button_primary', 'state_transition', nodes, new Set(['n4']))).toMatchObject({
            status: 'linked',
            target: { kind: 'link', sourceLayerNodeId: 'n4' },
        })
    })
})
