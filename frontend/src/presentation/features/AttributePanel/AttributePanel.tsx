import type { ReactNode } from "react"

import type { GuiAttribute, NodeKind } from "@/domain/designDecision"
import { findAttributeType } from "@/domain/designDecision"
import type { LayerNode, LayerType } from "@/domain/layerTree"
import { LAYER_LABEL_MAP, layerDisplayName } from "@/domain/layerTree"
import { LayerLabel } from "@/presentation/components/LayerIcon"
import { ATTRIBUTE_LABEL } from "@/presentation/utils/attributeLabels"

import * as styles from "./AttributePanel.css"

type Props = {
    node: LayerNode
    /** ノードの種類（SVG から判定）。分からなければ null */
    nodeKind: NodeKind | null
    /** このノードの属性 */
    attributes: readonly GuiAttribute[]
    /** 影響元（source）の表示に使う、プロジェクト内の全属性とノード */
    allAttributes: ReadonlyMap<string, GuiAttribute>
    layerNodes: readonly LayerNode[]
    isLoading: boolean
    error: Error | null
}

const LAYER_COLOR: Record<LayerType, string> = {
    page: "#2563eb",
    template: "#7c3aed",
    organism: "#059669",
    molecule: "#d97706",
    atom: "#6b7280",
}

const KIND_LABEL: Record<NodeKind, string> = {
    frame: "フレーム",
    rectangle: "四角形",
    ellipse: "楕円",
    vector: "ベクター",
    text: "テキスト",
    image: "画像",
}

/** 表示のまとまり。ここにない attribute_type は「その他」に入る */
const SECTIONS: { title: string; codes: string[] }[] = [
    { title: "位置とサイズ", codes: ["x", "y", "width", "height", "opacity"] },
    { title: "塗りと線", codes: ["fill", "stroke", "corner_radius"] },
    { title: "テキスト", codes: ["characters", "font_family", "font_size", "font_weight", "line_height", "letter_spacing", "text_align"] },
    { title: "形・画像", codes: ["path", "image_ref"] },
]

const TEXT_ALIGN_LABEL: Record<string, string> = { left: "左揃え", center: "中央揃え", right: "右揃え" }

/** 右サイドバー：選択中のノードに紐づく属性（attribute テーブル）の一覧 */
export function AttributePanel({ node, nodeKind, attributes, allAttributes, layerNodes, isLoading, error }: Props) {
    const byType = new Map(attributes.map((a) => [a.attributeType, a]))
    const known = new Set(SECTIONS.flatMap((s) => s.codes))
    const sections = [
        ...SECTIONS.map((s) => ({ title: s.title, items: s.codes.flatMap((c) => byType.get(c) ?? []) })),
        { title: "その他", items: attributes.filter((a) => !known.has(a.attributeType)).sort((a, b) => a.attributeType.localeCompare(b.attributeType)) },
    ].filter((s) => s.items.length > 0)

    /** 影響元の属性を「ノード名 の 属性名」で表す */
    function describeSource(id: string): string {
        const source = allAttributes.get(id)
        if (!source) return "（見つかりません）"
        const owner = layerNodes.find((n) => n.id === source.layerNodeId)
        return `${owner ? layerDisplayName(owner.figmaId) : "?"} の ${ATTRIBUTE_LABEL[source.attributeType] ?? source.attributeType}`
    }

    let content: ReactNode
    if (error) {
        content = (
            <p className={styles.errorMessage}>
                属性を読み込めませんでした（{error.message}）。migrations/007_create_attribute.sql を実行したか確認してください。
            </p>
        )
    } else if (isLoading) {
        content = <p className={styles.message}>読み込み中…</p>
    } else if (sections.length === 0) {
        content = <p className={styles.message}>このノードの属性はまだありません</p>
    } else {
        content = sections.map((section) => (
            <section key={section.title} className={styles.section}>
                <h3 className={styles.sectionTitle}>{section.title}</h3>
                {section.items.map((a) => (
                    <div key={a.id} className={styles.row} data-attribute-type={a.attributeType}>
                        <span className={styles.label} title={`${a.attributeType}: ${findAttributeType(a.attributeType)?.definition ?? ""}`}>
                            {ATTRIBUTE_LABEL[a.attributeType] ?? a.attributeType}
                        </span>
                        <span className={styles.value}>
                            {formatValue(a.attributeType, a.value)}
                            {a.sourceAttributeId && (
                                <span className={styles.sourceLink}>← 影響元: {describeSource(a.sourceAttributeId)}</span>
                            )}
                        </span>
                    </div>
                ))}
            </section>
        ))
    }

    return (
        <aside className={styles.panel} aria-label="属性" data-log-region="attribute-panel">
            <div className={styles.header}>
                <p className={styles.layerLabel} style={{ color: LAYER_COLOR[node.layer] }}>{LAYER_LABEL_MAP[node.layer]}</p>
                <p className={styles.nodeName}>
                    <LayerLabel figmaId={node.figmaId} layer={node.layer} nodeKind={nodeKind} />
                    {nodeKind && <span className={styles.kind}>{KIND_LABEL[nodeKind]}</span>}
                </p>
            </div>
            <div className={styles.body}>{content}</div>
        </aside>
    )
}

const px = (n: unknown) => (typeof n === "number" ? `${n} px` : String(n))

type PaintValue = { color: string; opacity?: number; weight?: number }

function Paints({ paints, empty }: { paints: PaintValue[]; empty: string }) {
    if (paints.length === 0) return <span className={styles.muted}>{empty}</span>
    return (
        <>
            {paints.map((p, i) => (
                <span key={i} className={styles.paint}>
                    <span className={styles.swatch} style={{ background: p.color, opacity: p.opacity ?? 1 }} />
                    {p.color}
                    {p.opacity !== undefined && p.opacity !== 1 && <span className={styles.muted}>{Math.round(p.opacity * 100)}%</span>}
                    {p.weight !== undefined && <span className={styles.muted}>{p.weight} px</span>}
                </span>
            ))}
        </>
    )
}

/** 属性の値を attribute_type に合わせて見やすくする */
function formatValue(type: string, value: unknown): ReactNode {
    switch (type) {
        case "x":
        case "y":
        case "width":
        case "height":
        case "font_size":
        case "letter_spacing":
            return px(value)
        case "corner_radius":
            return Array.isArray(value) ? value.map(px).join(" / ") : px(value)
        case "opacity":
            return typeof value === "number" ? `${Math.round(value * 100)}%` : String(value)
        case "line_height":
            return value === null ? <span className={styles.muted}>自動</span> : px(value)
        case "text_align":
            return TEXT_ALIGN_LABEL[String(value)] ?? String(value)
        case "fill":
            return Array.isArray(value) ? <Paints paints={value as PaintValue[]} empty="なし" /> : JSON.stringify(value)
        case "stroke":
            return Array.isArray(value) ? <Paints paints={value as PaintValue[]} empty="なし" /> : JSON.stringify(value)
        case "path":
            return <code className={styles.code} title={String(value)}>{String(value)}</code>
        default:
            if (value === null) return <span className={styles.muted}>—</span>
            return typeof value === "string" || typeof value === "number" ? String(value) : <code className={styles.code}>{JSON.stringify(value)}</code>
    }
}
