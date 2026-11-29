import { describe, expect, test } from 'vitest'

import type { LayerNode } from '@/domain/layerTree'

import type { ComponentStateGroup } from '../entities/StateGroup'
import { canAddState, groupOfNode, orderedStates, stateNodeIds } from './stateGroup'

const node = (id: string, svgId: string, layer: LayerNode['layer'] = 'organism'): LayerNode => ({
    id,
    figmaId: `O_${id}`,
    layer,
    parentId: null,
    order: 0,
    absorbedIds: [],
    svgId,
})

const homeHeader = node('home-header', 'P_home')
const menuHeader = node('menu-header', 'P_home_menu')
const searchHeader = node('search-header', 'P_search')
const homeFooter = node('home-footer', 'P_home')
const cartIcon = node('cart-icon', 'P_cart', 'atom')
const page = node('page', 'P_cart', 'page')
const layerNodes = [homeHeader, menuHeader, searchHeader, homeFooter, cartIcon, page]

const header: ComponentStateGroup = {
    id: 'g1',
    name: 'O_header',
    states: [
        { id: 's2', layerNodeId: 'menu-header', stateName: 'メニュー開', isBase: false, sortOrder: 1 },
        { id: 's1', layerNodeId: 'home-header', stateName: '通常', isBase: true, sortOrder: 0 },
    ],
}
const cart: ComponentStateGroup = {
    id: 'g2',
    name: 'A_cart',
    states: [{ id: 's3', layerNodeId: 'cart-icon', stateName: '空', isBase: true, sortOrder: 0 }],
}

describe('状態グループ', () => {
    test('ノードが入っているグループを引ける', () => {
        expect(groupOfNode([header, cart], 'menu-header')?.id).toBe('g1')
        expect(groupOfNode([header, cart], 'home-footer')).toBeNull()
    })

    test('基本状態を先頭に、残りを sortOrder 順に並べる', () => {
        const g = { ...header, states: [...header.states, { id: 's9', layerNodeId: 'x', stateName: '検索中', isBase: false, sortOrder: 0 }] }
        expect(orderedStates(g).map((s) => s.stateName)).toEqual(['通常', '検索中', 'メニュー開'])
    })

    test('グループに入っているノードの id を集める', () => {
        expect(stateNodeIds([header, cart])).toEqual(new Set(['home-header', 'menu-header', 'cart-icon']))
    })
})

describe('状態として加えられるか', () => {
    test('別ページの同じ層のノードは加えられる', () => {
        expect(canAddState([header], homeHeader, searchHeader, layerNodes)).toBeNull()
        // まだグループがないとき
        expect(canAddState([], homeFooter, searchHeader, layerNodes)).toBeNull()
    })

    test('自分自身・ページは加えられない', () => {
        expect(canAddState([], homeHeader, homeHeader, layerNodes)).toContain('別のレイヤー')
        expect(canAddState([], homeHeader, page, layerNodes)).toContain('有機体')
    })

    test('同じページの中のノードは加えられない（グループ内のどの状態と同じページでも）', () => {
        expect(canAddState([], homeHeader, homeFooter, layerNodes)).toContain('同じページ')
        // menu-header を選んでいても、グループの home-header と同じページの home-footer は加えられない
        expect(canAddState([header], menuHeader, homeFooter, layerNodes)).toContain('同じページ')
    })

    test('別のグループやすでにこのグループに入っているノードは加えられない', () => {
        expect(canAddState([header, cart], homeHeader, cartIcon, layerNodes)).toContain('A_cart')
        expect(canAddState([header], homeHeader, menuHeader, layerNodes)).toContain('すでにこのグループ')
    })
})
