import { style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

/** メジャーの色（MeasurementLayer と同じオレンジ） */
const ORANGE = "#ff6d00"

export const hint = style({ marginLeft: 4, fontWeight: 400 })

export const row = style({
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 4,
    marginTop: 6,
})

export const index = style({
    flexShrink: 0,
    width: 18,
    height: 18,
    borderRadius: "50%",
    background: ORANGE,
    color: "#fff",
    fontSize: 10,
    fontWeight: 700,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
})

const selectBase = {
    height: 26,
    padding: "0 4px",
    border: `1px solid ${vars.color.border}`,
    borderRadius: 4,
    background: vars.color.canvasBg,
    color: vars.color.text,
    fontSize: 11,
    fontFamily: "inherit",
} as const

export const select = style({ ...selectBase, flex: 1, minWidth: 0 })

export const axisSelect = style({ ...selectBase, flexShrink: 0 })

export const arrow = style({ flexShrink: 0, color: vars.color.textMuted, fontSize: 11 })

export const addButton = style({
    marginTop: 6,
    padding: "3px 10px",
    border: `1px dashed ${ORANGE}`,
    borderRadius: 4,
    background: "transparent",
    color: ORANGE,
    fontSize: 11,
    fontWeight: 600,
    cursor: "pointer",
    ":hover": { background: "rgba(255, 109, 0, 0.08)" },
    ":disabled": { opacity: 0.4, cursor: "default" },
})

/** 読むときの印（この設計根拠にメジャーがあること・ホバーで出ること） */
export const badge = style({
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    marginBottom: 6,
    padding: "1px 8px",
    borderRadius: 10,
    border: `1px solid ${ORANGE}`,
    color: ORANGE,
    fontSize: 11,
    fontWeight: 600,
})

/** メジャーを出しているあいだの設計根拠（ホバー中）。左にオレンジの線 */
export const itemActive = style({
    boxShadow: `inset 3px 0 0 ${ORANGE}`,
    paddingLeft: 8,
    marginLeft: -8,
})

/** 起点・終点（押してからツリーでレイヤーを選ぶ） */
export const pointButton = style({
    flex: 1,
    minWidth: 0,
    height: 26,
    padding: "0 8px",
    border: `1px solid ${vars.color.border}`,
    borderRadius: 4,
    background: vars.color.canvasBg,
    color: vars.color.text,
    fontSize: 11,
    fontFamily: "inherit",
    textAlign: "left",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    cursor: "pointer",
    ":hover": { borderColor: ORANGE },
})

/** ツリーでの指定を待っている起点・終点 */
export const pointButtonPicking = style({
    borderColor: ORANGE,
    borderStyle: "dashed",
    color: ORANGE,
    fontWeight: 600,
    background: "rgba(255, 109, 0, 0.08)",
})

/** 終点を選んでいる最中の「終点なし」 */
export const sizeButton = style({
    flexBasis: "100%",
    marginLeft: 22,
    padding: "2px 8px",
    border: "none",
    background: "transparent",
    color: ORANGE,
    fontSize: 10,
    textAlign: "left",
    textDecoration: "underline",
    cursor: "pointer",
})

export const usage = style({ margin: "6px 0 0", fontSize: 10, color: vars.color.textMuted })
