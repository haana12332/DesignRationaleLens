/** 属性（attribute_type）の短い表示名。詳しい定義は domain の findAttributeType(code).definition */
export const ATTRIBUTE_LABEL: Record<string, string> = {
    // Figma 由来
    x: "X", y: "Y", width: "幅", height: "高さ", opacity: "不透明度",
    fill: "塗り", stroke: "線", corner_radius: "角丸",
    characters: "文字列", font_family: "フォント", font_size: "文字サイズ", font_weight: "太さ",
    line_height: "行の高さ", letter_spacing: "文字間隔", text_align: "揃え",
    path: "形（path）", image_ref: "画像",
    // 研究者が入力するもの
    padding: "内側の余白", padding_top: "上の余白", padding_right: "右の余白", padding_bottom: "下の余白", padding_left: "左の余白",
    order: "並び順", gap: "間隔", composition: "組み合わせ",
    class_or_token: "クラス・トークン", input_format: "入力の仕様", selection_rule: "選択の制約",
    validation_rule: "検証ルール", visibility: "表示条件", scroll_behavior: "スクロール時の挙動",
    responsive: "レスポンシブ", purpose: "目的", variant: "バリアント", target_device: "想定デバイス",
}

export const attributeLabel = (code: string) => ATTRIBUTE_LABEL[code] ?? code

/** 属性の値を 1 行の文字列にする（設計根拠の見出しなど、短く見せたいとき用） */
export function formatAttributeValueText(code: string, value: unknown): string {
    if (value === null || value === undefined) return code === "line_height" ? "自動" : "未定"
    if (typeof value === "number") return code === "opacity" ? `${Math.round(value * 100)}%` : `${value}`
    if (typeof value === "string") return value.length > 40 ? `${value.slice(0, 40)}…` : value
    if (Array.isArray(value)) {
        if (value.length === 0) return "なし"
        if (value.every((v) => typeof v === "object" && v !== null && "color" in v)) {
            return value.map((v) => (v as { color: string }).color).join(", ")
        }
        return value.join(" / ")
    }
    return JSON.stringify(value)
}
