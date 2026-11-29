import { describe, expect, it } from 'vitest'

import { DESIGN_DECISION_TYPES } from '../types'
import { findDecisionTypeByEnglishName } from './invariants'
import { findRecordChoice, mainTextField, recordableChoices } from './recording'

/**
 * 判断型の一覧（types/index.ts）が、スプレッドシート「[重要]設計時の判断型一覧」と一致することの確認。
 * スプレッドシートを直したら、ここの表も合わせる。
 */

/** 「定義」シート（この順が表の #） */
const DEFINITIONS: [code: string, name: string, definition: string][] = [
    ['object_creation', 'オブジェクトの作成', 'オブジェクトや状態遷移リンクを作る理由を決める判断'],
    ['object_scope', 'オブジェクトの担当範囲', 'オブジェクトがやること・やらないことと、その範囲にした理由を決める判断'],
    ['token_class_design', 'トークン・クラスの設計判断', '既存のクラスやデザイントークンを、その目的のまま流用するか、新しく作るかを決める判断'],
    ['static_property', '静的プロパティの調整判断', '寸法・座標・余白・色・タイポグラフィーなど、オブジェクトの静的な見た目を決める判断'],
    ['dynamic_property', '動的プロパティの調整判断', 'スクロール時の挙動やレスポンシブ対応など、オブジェクトの動的な振る舞いを決める判断'],
    ['arrangement', 'オブジェクトの配置(順序・間隔)の判断', 'オブジェクトの中にある複数のオブジェクトの並び順と間隔を決める判断'],
    ['state_design', '状態設計', '状態を作る理由と、その状態が起きる条件を決める判断'],
    ['data_input', 'データ入力の設計判断', '入力欄の仕様・選択の制約・検証ルールを決める判断'],
    [
        'state_transition',
        '状態遷移の設計判断',
        '操作によって起きる遷移先・アニメーション・遷移先の初期状態・戻ったときの状態・渡す値など、状態遷移の振る舞いすべてを決める判断',
    ],
]

/** 「集計表」で 1 以上の層（ページ・テンプレート・有機体・分子・原子・状態遷移リンク） */
const PLACES_BY_CODE: Record<string, string[]> = {
    object_creation: ['page', 'template', 'organism', 'molecule', 'atom', 'link'],
    object_scope: ['page', 'organism', 'molecule'],
    token_class_design: ['template', 'organism', 'molecule', 'atom'],
    static_property: ['page', 'template', 'organism', 'molecule', 'atom'],
    dynamic_property: ['template', 'organism', 'molecule', 'atom'],
    arrangement: ['template', 'organism', 'molecule'],
    state_design: ['organism', 'molecule', 'atom'],
    data_input: ['molecule'],
    state_transition: ['link'],
}

describe('判断型の一覧（スプレッドシートの「定義」シート）', () => {
    it('9 種が表の順に並び、名前と定義がスプレッドシートと同じ', () => {
        expect(DESIGN_DECISION_TYPES.map((t) => t.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
        expect(DESIGN_DECISION_TYPES.map((t) => [t.code, t.name, t.definition])).toEqual(DEFINITIONS)
    })

    it('記録できる層が「集計表」と同じ', () => {
        const places = (code: string) => {
            const result = new Set<string>()
            for (const place of ['page', 'template', 'organism', 'molecule', 'atom'] as const) {
                for (const view of ['component', 'attribute'] as const) {
                    if (recordableChoices(view, place).some((c) => c.code === code)) result.add(place)
                }
            }
            if (recordableChoices('link', 'link').some((c) => c.code === code)) result.add('link')
            return [...result]
        }
        for (const t of DESIGN_DECISION_TYPES) expect([t.code, places(t.code)]).toEqual([t.code, PLACES_BY_CODE[t.code]])
    })
})

describe('英語名（操作ログの名前）', () => {
    it('英語名・別名はすべて違う', () => {
        const names = DESIGN_DECISION_TYPES.flatMap((t) => [t.englishName, ...(t.logAliases ?? [])])
        expect(new Set(names).size).toBe(names.length)
        for (const t of DESIGN_DECISION_TYPES) expect(t.englishName).toMatch(/DetermineType$/)
    })

    it('以前の判断型の名前も、新しい判断型として取り込める', () => {
        const cases: [string, string][] = [
            ['objectPurposeDetermineType', 'object_creation'],
            ['childCompositionDetermineType', 'object_scope'],
            ['classOrTokenPurposeDetermineType', 'token_class_design'],
            ['classOrTokenReuseDetermineType', 'token_class_design'],
            ['classAdoptionDetermineType', 'token_class_design'],
            ['designTokenAdoptionDetermineType', 'token_class_design'],
            ['stateDetermineType', 'state_design'],
            ['statesDetermineType', 'state_design'],
            ['targetDeviceDetermineType', 'static_property'],
            ['objectCreationDetermineType', 'object_creation'],
        ]
        for (const [name, code] of cases) expect([name, findDecisionTypeByEnglishName(name)?.code]).toEqual([name, code])
        expect(findDecisionTypeByEnglishName('interactionDetermineType')).toBeNull()
    })
})

describe('記録欄', () => {
    it('見出しをプロパティ名から作るのは、静的・動的プロパティの調整判断だけ', () => {
        expect(DESIGN_DECISION_TYPES.filter((t) => t.propertyHeading).map((t) => t.code).sort()).toEqual([
            'dynamic_property',
            'static_property',
        ])
    })

    it('トークン・クラスの設計判断は、クラス（左）・トークン（右）とも画像・定義・採用理由の順', () => {
        for (const target of ['component', 'attribute'] as const) {
            const choice = findRecordChoice('token_class_design', target)!
            expect(choice.spec.fields.map((f) => f.label)).toEqual(['画像', '定義', '採用理由'])
            expect(mainTextField(choice.spec)?.label).toBe('採用理由')
        }
        expect(findRecordChoice('token_class_design', 'component')!.label).toBe('クラスの設計判断')
        expect(findRecordChoice('token_class_design', 'attribute')!.label).toBe('デザイントークンの設計判断')
    })

    it('オブジェクトの担当範囲は、やること・やらないことと、担当範囲の理由（メイン）', () => {
        const spec = findRecordChoice('object_scope', 'component')!.spec
        expect(spec.fields.map((f) => f.label)).toEqual(['やること', 'やらないこと', '担当範囲の理由', '画像'])
        expect(mainTextField(spec)?.key).toBe('comment')
    })

    it('状態設計は作成理由と起きる条件の 2 つ。状態に付けるときは画像なし', () => {
        expect(findRecordChoice('state_design', 'component')!.spec.fields.map((f) => f.label)).toEqual(['作成理由', 'その状態が起きる条件', '画像'])
        expect(recordableChoices('state', 'organism').map((c) => c.code)).toEqual(['state_design'])
        expect(findRecordChoice('state_design', 'state')!.spec.fields.map((f) => f.label)).toEqual(['作成理由', 'その状態が起きる条件'])
    })

    it('想定デバイスは判断型ではなく、ページの静的プロパティとして記録する', () => {
        const staticProperty = DESIGN_DECISION_TYPES.find((t) => t.code === 'static_property')!
        expect(staticProperty.attributeTypes.find((a) => a.code === 'target_device')?.layerTypes).toEqual(['page'])
        expect(DESIGN_DECISION_TYPES.map((t) => t.code as string)).not.toContain('target_device')
    })
})
