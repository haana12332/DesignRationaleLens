import type { LayerType } from '@/domain/layerTree'
import type { RationaleFieldValue, RationalePayload } from '../entities/Rationale'
import type { AttributeTypeDefinition, NodeKind } from '../entities/AttributeType'
import type { DecisionTypeDefinition, RecordField, RecordPlace, RecordSpec, RecordTarget } from '../entities/DesignDecisionType'
import { DESIGN_DECISION_TYPES } from '../types'
import { measurementsOf, withMeasurements } from './measurement'
import { isAttributeUsed } from './propertyGroups'

/*
 * 設計根拠の記録の決まり（どの層で・どの判断型を・何に付けて・何を記録するか）。
 * 中身は各判断型のファイル（types/*.ts）の record に書いてあり、ここはそれを引くだけ。
 */

/** 設計根拠を入力する場所（画面の上での区分） */
export type RecordView = 'component' | 'attribute' | 'link' | 'state'

/** 選べる判断型 1 つ分 */
export type RecordChoice = {
    code: string
    /** 保存先の種類 */
    target: RecordTarget
    label: string
    spec: RecordSpec
    decision: DecisionTypeDefinition
}

/** どの判断型にも付けられる画像（参考にした UI・検討したほかの案など）。複数枚 */
export const IMAGES_FIELD: RecordField = { key: 'images', label: '画像', kind: 'images' }

/** 記録項目に画像がなければ、最後に画像（複数枚）を足す（images: false の判断型には足さない） */
export function withImages(spec: RecordSpec): RecordSpec {
    if (spec.images === false || spec.fields.some((f) => f.key === IMAGES_FIELD.key)) return spec
    return { ...spec, fields: [...spec.fields, IMAGES_FIELD] }
}

function choice(decision: DecisionTypeDefinition, target: RecordTarget): RecordChoice | null {
    const defined = decision.record?.[target]
    if (!defined) return null
    const spec = withImages(defined)
    return { code: decision.code, target, label: spec.label ?? decision.name, spec, decision }
}

/**
 * その場所で選べる判断型（表の # の順）。
 * - component … 層ノードを見ているときの左コンテナ
 * - attribute … 層ノードを見ているときの右コンテナ
 * - link      … 状態遷移リンクのコンテナ
 * - state     … 状態グループの 1 つの状態（place はその状態のノードの層）
 */
export function recordableChoices(view: RecordView, place: RecordPlace): RecordChoice[] {
    const result: RecordChoice[] = []
    for (const decision of [...DESIGN_DECISION_TYPES].sort((a, b) => a.order - b.order)) {
        const c = choice(decision, view)
        if (c && c.spec.places.includes(place)) result.push(c)
    }
    return result
}

/** 判断型と保存先から、記録の決まりを引く */
export function findRecordChoice(code: string, target: RecordTarget): RecordChoice | null {
    const decision = DESIGN_DECISION_TYPES.find((d) => d.code === code)
    return decision ? choice(decision, target) : null
}

/** 何も入力していない状態の payload */
export function emptyPayload(spec: RecordSpec): RationalePayload {
    return Object.fromEntries(
        spec.fields.map((f) => [f.key, f.kind === 'list' || f.kind === 'images' ? [] : f.kind === 'image' ? null : '']),
    )
}

const isFilled = (value: RationaleFieldValue | undefined): boolean => {
    if (value === null || value === undefined) return false
    if (typeof value === 'string') return value.trim() !== ''
    if (Array.isArray(value)) return value.some((v) => (typeof v === 'string' ? v.trim() !== '' : v.dataUrl !== ''))
    return value.dataUrl !== ''
}

/** どれか 1 つでも項目が入力されているか（空の設計根拠は保存しない） */
export function hasContent(spec: RecordSpec, payload: RationalePayload): boolean {
    return spec.fields.some((f) => isFilled(payload[f.key]))
}

/** メインのコメントを入れる項目（main の印がある text 項目。なければ先頭の text 項目） */
export function mainTextField(spec: RecordSpec): RecordField | null {
    return spec.fields.find((f) => f.kind === 'text' && f.main) ?? spec.fields.find((f) => f.kind === 'text') ?? null
}

/** メインのコメント（mainTextField の値）。一覧の見出しや DB の content に使う */
export function mainComment(spec: RecordSpec, payload: RationalePayload): string {
    const field = mainTextField(spec)
    const value = field ? payload[field.key] : null
    return typeof value === 'string' ? value : ''
}

/** 項目以外に payload に持つもの：利用者が付けたタイトル、属性の設計根拠が指すプロパティ（属性のまとまり） */
export const TITLE_KEY = 'title'
/** 記録したときの画面（操作ログから取り込んだ画像）。判断型の記録項目とは別に残す */
export const SNAPSHOTS_KEY = 'snapshots'
export const PROPERTIES_KEY = 'properties'

/** 表示するタイトル。利用者が付けていなければ判断型の名前 */
export function titleOf(payload: RationalePayload, fallback: string): string {
    const title = payload[TITLE_KEY]
    return typeof title === 'string' && title.trim() !== '' ? title.trim() : fallback
}

/** 保存前の掃除：リストの空行を落とし、文字列の前後の空白を取る。タイトルとプロパティは残す */
export function normalizePayload(spec: RecordSpec, payload: RationalePayload): RationalePayload {
    const result: RationalePayload = Object.fromEntries(
        spec.fields.map((f) => {
            const value = payload[f.key]
            if (f.kind === 'list') {
                const items = Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
                return [f.key, items.map((v) => v.trim()).filter(Boolean)]
            }
            if (f.kind === 'images') {
                const images = Array.isArray(value) ? value.filter((v) => typeof v === 'object' && v !== null && v.dataUrl !== '') : []
                return [f.key, images]
            }
            if (f.kind === 'text') return [f.key, typeof value === 'string' ? value.trim() : '']
            return [f.key, value && typeof value === 'object' && !Array.isArray(value) ? value : null]
        }),
    )
    const title = payload[TITLE_KEY]
    if (typeof title === 'string' && title.trim() !== '') result[TITLE_KEY] = title.trim()
    const properties = payload[PROPERTIES_KEY]
    if (Array.isArray(properties) && properties.length > 0) result[PROPERTIES_KEY] = properties.filter((p): p is string => typeof p === 'string')
    const snapshots = payload[SNAPSHOTS_KEY]
    if (Array.isArray(snapshots) && snapshots.length > 0) result[SNAPSHOTS_KEY] = snapshots
    // メジャーは記録項目ではないが、設計根拠に付けて残す
    return withMeasurements(result, measurementsOf(payload))
}

/**
 * 属性に付ける判断型で「プロパティ」として選べる属性。
 * その判断型に付く属性のうち、ノードの層・種類で許されるもの（種類が分からなければ種類では絞らない）。
 */
export function propertyChoices(code: string, layer: LayerType, nodeKind: NodeKind | null): AttributeTypeDefinition[] {
    const decision = DESIGN_DECISION_TYPES.find((d) => d.code === code)
    if (!decision?.record?.attribute) return []
    return decision.attributeTypes.filter(
        (a) =>
            a.owners.includes('node') &&
            (a.layerTypes === null || a.layerTypes.includes(layer)) &&
            (a.nodeKinds === null || nodeKind === null || a.nodeKinds.includes(nodeKind)),
    )
}

/**
 * 右コンテナで実際に選べるプロパティ。
 * - Figma 由来の属性（位置・塗りなど）… そのコンポーネントで使われているものだけ
 * - 手で決める属性（トークン・表示条件など）… SVG からは取れず値が空のことが多いので、いつでも選べる
 */
export function selectablePropertyChoices(
    code: string,
    layer: LayerType,
    nodeKind: NodeKind | null,
    valueOf: (attributeType: string) => unknown,
): AttributeTypeDefinition[] {
    return propertyChoices(code, layer, nodeKind).filter((a) => !a.figmaOrigin || isAttributeUsed(a.code, valueOf(a.code)))
}
