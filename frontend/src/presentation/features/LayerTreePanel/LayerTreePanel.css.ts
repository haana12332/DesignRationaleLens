import { style, styleVariants } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

/** 層ごとの略称バッジ（P / T / O / M / A） */
export const layerBadge = styleVariants({
    page:     { fontSize: 10, fontWeight: "bold", color: "#2563eb", minWidth: 12 },
    template: { fontSize: 10, fontWeight: "bold", color: "#7c3aed", minWidth: 12 },
    organism: { fontSize: 10, fontWeight: "bold", color: "#059669", minWidth: 12 },
    molecule: { fontSize: 10, fontWeight: "bold", color: "#d97706", minWidth: 12 },
    atom:     { fontSize: 10, fontWeight: "bold", color: "#6b7280", minWidth: 12 },
})

/** プロトタイプの動作（画面遷移・オーバレイ）が付いているレイヤーの印 */
export const actionMark = style({
    fontSize: 11,
    color: vars.color.accent,
})

/** レイヤーを指定してもらっている最中の案内（メジャーの起点・終点）。メジャーと同じオレンジ */
export const pickBanner = style({
    position: "sticky",
    top: 0,
    zIndex: 1,
    display: "flex",
    flexDirection: "column",
    gap: 4,
    margin: "4px 8px 6px",
    padding: "8px 10px",
    border: "1px solid #ff6d00",
    borderRadius: 6,
    background: "#3a2410",
    fontSize: 11,
    lineHeight: 1.5,
})

export const pickPrompt = style({ color: "#ffb37a", fontWeight: 600 })

export const pickError = style({ color: "#fca5a5" })

export const pickCancel = style({
    alignSelf: "flex-start",
    padding: "2px 8px",
    border: "1px solid #ff6d00",
    borderRadius: 4,
    background: "transparent",
    color: "#ffb37a",
    fontSize: 10,
    cursor: "pointer",
})

/** 状態グループに入っているレイヤーの印 */
export const stateMark = style({
    marginLeft: 4,
    fontSize: 11,
    color: "#a78bfa",
})
