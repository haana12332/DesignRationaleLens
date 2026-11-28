import type { ReactNode } from "react"

import { formatAttributeValueText } from "@/presentation/utils/attributeLabels"

import * as styles from "./RationaleEditor.css"

type Props = {
    /** 表示する属性（まとまりなら複数。例: x, y） */
    attributeTypes: readonly string[]
    /** 属性の現在の値 */
    valueOf: (attributeType: string) => unknown
}

const WEIGHT_NAME: Record<number, string> = {
    100: "Thin", 200: "ExtraLight", 300: "Light", 400: "Regular", 500: "Medium",
    600: "SemiBold", 700: "Bold", 800: "ExtraBold", 900: "Black",
}
const ALIGN_NAME: Record<string, string> = { left: "左揃え", center: "中央揃え", right: "右揃え" }

const num = (v: unknown) => (typeof v === "number" ? `${Math.round(v * 100) / 100}` : "—")
const PADDING_SIDES = [["padding_top", "上"], ["padding_right", "右"], ["padding_bottom", "下"], ["padding_left", "左"]] as const

/** 値 1 つ分の枠。prefix は枠の中の左に薄く出す（X・Y・W・H など） */
export function PropertyBox({ prefix, children }: { prefix?: string; children: ReactNode }) {
    return (
        <span className={styles.propBox}>
            {prefix && <span className={styles.propLabel}>{prefix}</span>}
            {children}
        </span>
    )
}

/** Figma のデザインパネルのように、属性の値を 1 つずつ枠に入れて見せる */
export function PropertyView({ attributeTypes, valueOf }: Props) {
    const has = (code: string) => attributeTypes.includes(code)

    // 位置・サイズ: 2 列（X / Y、W / H）
    if (has("x") || has("width")) {
        const pairs: [string, string][] = has("x") ? [["X", "x"], ["Y", "y"]] : [["W", "width"], ["H", "height"]]
        return (
            <div className={styles.propGrid}>
                {pairs.filter(([, code]) => has(code)).map(([label, code]) => (
                    <PropertyBox key={code} prefix={label}>{num(valueOf(code))}</PropertyBox>
                ))}
            </div>
        )
    }

    // 余白: 付けた方向だけ、上・右・下・左の順に並べる
    if (attributeTypes.some((c) => c.startsWith("padding_"))) {
        return (
            <div className={styles.propGrid}>
                {PADDING_SIDES.filter(([code]) => has(code)).map(([code, label]) => (
                    <PropertyBox key={code} prefix={label}>{num(valueOf(code))}</PropertyBox>
                ))}
            </div>
        )
    }

    // テキスト: フォント、太さ、サイズ、その下に 行間 / 文字間隔
    if (attributeTypes.some((c) => c.startsWith("font_") || c === "line_height" || c === "letter_spacing")) {
        const size = valueOf("font_size")
        const weight = valueOf("font_weight")
        const lineHeight = valueOf("line_height")
        const spacing = valueOf("letter_spacing")
        const spacingPercent =
            typeof spacing === "number" && typeof size === "number" && size > 0 ? `${Math.round((spacing / size) * 100)}%` : num(spacing)
        return (
            <div className={styles.propStack}>
                {has("font_family") && <PropertyBox>{String(valueOf("font_family"))}</PropertyBox>}
                {has("font_weight") && <PropertyBox>{typeof weight === "number" ? WEIGHT_NAME[weight] ?? weight : String(weight)}</PropertyBox>}
                {has("font_size") && <PropertyBox>{num(size)}</PropertyBox>}
                {(has("line_height") || has("letter_spacing")) && (
                    <div className={styles.propGrid}>
                        <span className={styles.propLabel}>行間</span>
                        <span className={styles.propLabel}>文字間隔</span>
                        <PropertyBox>{has("line_height") ? (lineHeight === null ? "自動" : num(lineHeight)) : "—"}</PropertyBox>
                        <PropertyBox>{has("letter_spacing") ? spacingPercent : "—"}</PropertyBox>
                    </div>
                )}
                {has("text_align") && <PropertyBox>{ALIGN_NAME[String(valueOf("text_align"))] ?? String(valueOf("text_align"))}</PropertyBox>}
            </div>
        )
    }

    // 塗り・線: 色見本つき。重なっている数だけ枠を並べる
    const code = attributeTypes[0]
    const value = valueOf(code)
    if ((code === "fill" || code === "stroke") && Array.isArray(value)) {
        return (
            <div className={styles.propStack}>
                {(value as { color: string; opacity?: number; weight?: number }[]).map((p, i) => (
                    <PropertyBox key={i}>
                        <span className={styles.swatch} style={{ background: p.color, opacity: p.opacity ?? 1 }} />
                        <span style={{ flex: 1 }}>{p.color}</span>
                        {p.opacity !== undefined && <span className={styles.propLabel}>{Math.round(p.opacity * 100)}%</span>}
                        {p.weight !== undefined && <span className={styles.propLabel}>{p.weight}</span>}
                    </PropertyBox>
                ))}
            </div>
        )
    }

    // 角丸が 4 隅で違うときは 4 つの枠
    if (code === "corner_radius" && Array.isArray(value)) {
        return (
            <div className={styles.propGrid}>
                {(["左上", "右上", "右下", "左下"] as const).map((corner, i) => (
                    <PropertyBox key={corner} prefix={corner}>{num(value[i])}</PropertyBox>
                ))}
            </div>
        )
    }

    return <PropertyBox>{formatAttributeValueText(code, value)}</PropertyBox>
}
