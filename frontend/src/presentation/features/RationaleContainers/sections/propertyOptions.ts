import type { GuiAttribute, NodeKind, Rationale, RecordChoice } from "@/domain/designDecision"
import { groupProperties, selectablePropertyChoices } from "@/domain/designDecision"
import type { LayerNode } from "@/domain/layerTree"
import { attributeLabel } from "@/presentation/utils/attributeLabels"

import { summarizeProperty } from "./propertySummary"
import type { PropertyOption } from "./RationaleList"

/**
 * 属性の判断型で選べるプロパティ（構造型の右コンテナ・時系列型の編集で共通）。
 * Figma 由来はこのコンポーネントで使われているものだけ、手で決める属性はいつでも。位置・サイズ・テキストはまとめる。
 */
export function buildPropertyOptions(
    code: string,
    node: LayerNode,
    nodeKind: NodeKind | null,
    attributes: readonly GuiAttribute[] | undefined,
): PropertyOption[] {
    const valueOf = (attributeType: string) => attributes?.find((a) => a.attributeType === attributeType)?.value
    const usable = selectablePropertyChoices(code, node.layer, nodeKind, valueOf).map((a) => a.code)
    return groupProperties(usable).map((g) => ({
        key: g.key,
        label: g.label ?? attributeLabel(g.key),
        summary: summarizeProperty(g.attributeTypes, valueOf),
        attributeTypes: g.attributeTypes,
    }))
}


/** 保存済みの属性の設計根拠が指すプロパティ（まとまりなら payload.properties、なければ付いている属性） */
export function propertyTypesOf(rationale: Rationale): string[] {
    const listed = Array.isArray(rationale.payload.properties)
        ? rationale.payload.properties.filter((p): p is string => typeof p === "string")
        : []
    return listed.length > 0 ? listed : rationale.attributeType ? [rationale.attributeType] : []
}

/**
 * 設計根拠の見出し。静的・動的プロパティは「サイズの調整」「表示条件の調整」のように、どのプロパティかで名前を付ける。
 * プロパティがわからないときは判断型の名前（choice.label）
 */
export function propertyHeading(choice: RecordChoice, attributeTypes: readonly string[]): string {
    // 見出しの作り方は判断型の定義（propertyHeading）にある
    if (!choice.decision.propertyHeading || attributeTypes.length === 0) return choice.label
    const names = groupProperties([...attributeTypes]).map((g) => g.label ?? attributeLabel(g.key))
    return `${names.join("・")}の調整`
}

/** 見出しだけ差し替えた判断型（RationaleItem に渡す） */
export function withPropertyHeading(choice: RecordChoice, attributeTypes: readonly string[]): RecordChoice {
    const label = propertyHeading(choice, attributeTypes)
    return label === choice.label ? choice : { ...choice, label }
}
