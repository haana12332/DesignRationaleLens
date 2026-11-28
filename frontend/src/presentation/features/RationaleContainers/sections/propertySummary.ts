import { formatAttributeValueText } from "@/presentation/utils/attributeLabels"

const num = (v: unknown) => (typeof v === "number" ? `${Math.round(v * 100) / 100}` : "—")
const PADDING_PREFIX = [["padding_top", "上"], ["padding_right", "右"], ["padding_bottom", "下"], ["padding_left", "左"]] as const

/** プロパティの選択肢に出す、値の短い要約（例: X 292 / Y 16） */
export function summarizeProperty(attributeTypes: readonly string[], valueOf: (code: string) => unknown): string {
    if (attributeTypes.includes("x")) return `X ${num(valueOf("x"))} / Y ${num(valueOf("y"))}`
    if (attributeTypes.includes("width")) return `W ${num(valueOf("width"))} / H ${num(valueOf("height"))}`
    if (attributeTypes.includes("font_family") || attributeTypes.includes("font_size")) {
        return [valueOf("font_family"), valueOf("font_size")].filter((v) => v !== undefined).join(" ")
    }
    if (attributeTypes.some((c) => c.startsWith("padding_"))) {
        return PADDING_PREFIX.filter(([c]) => attributeTypes.includes(c)).map(([c, p]) => `${p} ${num(valueOf(c))}`).join(" / ")
    }
    return attributeTypes.map((c) => formatAttributeValueText(c, valueOf(c))).join(" / ")
}
