import type { LayerNode, LayerType } from '@/domain/layerTree'

import type { RecordSpec } from '../entities/DesignDecisionType'
import type { RationalePayload } from '../entities/Rationale'
import type { RecordChoice } from './recording'
import { findRecordChoice, mainTextField, recordableChoices, TITLE_KEY } from './recording'

/*
 * 時系列型の設計根拠（プロジェクト直下の行）を、キャンバスの要素に紐づけて構造型にも出すための決まり。
 * 構造型は「付け先（コンポーネント・属性・リンク）」と「判断型」の組で設計根拠を表示するので、
 * 要素の層で選べる組だけを選ばせ、記録項目の形（コメントをどの key に入れるか）もその組に合わせる。
 */

/** 時系列型の設計根拠の付け先。attribute は属性のまとまり（位置・サイズなど）の attribute_type の並び */
export type TimelineTarget =
    | { kind: 'component'; layerNodeId: string }
    | { kind: 'attribute'; layerNodeId: string; attributeTypes: string[] }
    | { kind: 'link'; sourceLayerNodeId: string }

/**
 * 要素（の層）で選べる判断型と付け先の組。表の順に、コンポーネント → 属性 → リンク。
 * - 属性は、その判断型で選べるプロパティがあるものだけ（なければ構造型で表示する場所がない）
 * - リンクは、その要素に画面遷移が付いているときだけ
 */
export function linkableChoices(
    layer: LayerType,
    options: { hasTransition: boolean; hasPropertyOptions: (code: string) => boolean },
): RecordChoice[] {
    return [
        ...recordableChoices('component', layer),
        ...recordableChoices('attribute', layer).filter((c) => options.hasPropertyOptions(c.code)),
        ...(options.hasTransition ? recordableChoices('link', 'link') : []),
    ]
}

/** 選択肢の値（同じ判断型でもコンポーネントと属性で別の選択肢にする） */
export const choiceKey = (c: Pick<RecordChoice, 'code' | 'target'>) => `${c.target}:${c.code}`

/** 判断型の記録の決まり。付け先が決まっていなければ、コンポーネント → 属性 → リンクの順で最初にあるもの */
export function specForCode(code: string, target?: RecordChoice['target']): RecordSpec | null {
    if (target) return findRecordChoice(code, target)?.spec ?? null
    return (findRecordChoice(code, 'component') ?? findRecordChoice(code, 'attribute') ?? findRecordChoice(code, 'link'))?.spec ?? null
}

/** 記録の決まりの中で、コメントを入れる key（先頭の文章項目。なければ先頭のリスト項目） */
export function commentKeyOf(spec: RecordSpec | null): { key: string; list: boolean } {
    const text = spec ? mainTextField(spec) : null
    if (text) return { key: text.key, list: false }
    const list = spec?.fields.find((f) => f.kind === 'list')
    if (list) return { key: list.key, list: true }
    return { key: 'comment', list: false }
}

/** payload からコメントを読む（commentKeyOf の逆）。なければ content */
export function commentOf(spec: RecordSpec | null, payload: RationalePayload, content: string): string {
    const { key, list } = commentKeyOf(spec)
    const value = payload[key]
    if (list && Array.isArray(value)) return value.filter((v): v is string => typeof v === 'string').join('\n')
    if (typeof value === 'string' && value !== '') return value
    return content
}

/**
 * 時系列型で入力したコメント・タイトルを、判断型の記録項目の形にした payload と content。
 * 元の payload にある画像・記録時の画面・メジャー・対象の階層などはそのまま残す。
 */
export function payloadForChoice(
    spec: RecordSpec | null,
    input: { comment: string; title?: string; existing?: RationalePayload },
): { payload: RationalePayload; content: string } {
    const comment = input.comment.trim()
    const payload: RationalePayload = { ...(input.existing ?? {}) }
    const { key, list } = commentKeyOf(spec)
    payload[key] = list ? comment.split('\n').map((s) => s.trim()).filter(Boolean) : comment
    const title = input.title?.trim() ?? ''
    if (title) payload[TITLE_KEY] = title
    else delete payload[TITLE_KEY]
    return { payload, content: comment }
}

/** 取り込んだログの行が、どの要素に自動で紐づいたか（紐づかなかった理由） */
export type AutoLinkResult =
    | { status: 'linked'; target: TimelineTarget; node: LayerNode }
    | { status: 'ambiguous' | 'not_found' | 'unsupported'; target: null; node: null }

/**
 * ログの要素名（Figma のレイヤー名）と判断型から、付け先を自動で決める。
 * - 名前が一致する要素が 1 つだけで、その層のコンポーネントに付けられる判断型 → コンポーネント
 * - リンクにだけ付ける判断型（状態遷移など）で、その要素に画面遷移がある → リンク
 * - 一致する要素がない・複数ある、属性にだけ付ける判断型（プロパティを選ぶ必要がある）→ 未紐づけ
 */
export function autoTargetForImport(
    elementName: string,
    determineType: string,
    nodes: readonly LayerNode[],
    transitionSourceIds: ReadonlySet<string>,
): AutoLinkResult {
    const matches = elementName ? nodes.filter((n) => n.figmaId === elementName) : []
    if (matches.length === 0) return { status: 'not_found', target: null, node: null }
    if (matches.length > 1) return { status: 'ambiguous', target: null, node: null }
    const node = matches[0]
    const component = findRecordChoice(determineType, 'component')
    if (component && component.spec.places.includes(node.layer)) {
        return { status: 'linked', target: { kind: 'component', layerNodeId: node.id }, node }
    }
    if (findRecordChoice(determineType, 'link') && transitionSourceIds.has(node.id)) {
        return { status: 'linked', target: { kind: 'link', sourceLayerNodeId: node.id }, node }
    }
    return { status: 'unsupported', target: null, node: null }
}
