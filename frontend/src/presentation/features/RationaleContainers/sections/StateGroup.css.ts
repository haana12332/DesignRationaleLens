import { style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

const STATE_COLOR = "#a78bfa"

// ---- 「状態」欄 ----

export const states = style({
    marginTop: 32,
    display: "flex",
    flexDirection: "column",
    gap: 16,
})

export const statesTitle = style({ margin: 0, fontSize: 20, fontWeight: 700 })

export const card = style({
    padding: "12px 12px 14px",
    borderRadius: 8,
    border: `1px solid ${vars.color.border}`,
    background: "rgba(167,139,250,0.04)",
})

export const cardCurrent = style({ borderColor: STATE_COLOR })

export const cardHeader = style({
    display: "flex",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
})

export const stateName = style({ margin: 0, fontSize: 16, fontWeight: 700 })

export const badge = style({
    padding: "1px 8px",
    borderRadius: 10,
    fontSize: 11,
    fontWeight: 600,
    background: vars.color.hoverBg,
    color: vars.color.textMuted,
})

export const badgeCurrent = style({ background: STATE_COLOR, color: "#1a1a1a" })

export const pageName = style({ fontSize: 12, color: vars.color.textMuted })

export const cardMenu = style({ marginLeft: "auto" })

export const note = style({ margin: "8px 0 0", fontSize: 12, lineHeight: 1.6, color: vars.color.textMuted })

// ---- 状態の追加 ----

export const addState = style({
    padding: "12px 14px",
    borderRadius: 8,
    border: `1px dashed ${vars.color.border}`,
    background: "transparent",
    color: vars.color.accent,
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
    ":hover": { borderColor: STATE_COLOR, background: "rgba(167,139,250,0.08)" },
    ":disabled": { opacity: 0.4, cursor: "not-allowed" },
})

/** レイヤーツリーで選んでもらっている間 */
export const picking = style({
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 6,
    padding: "12px 14px",
    borderRadius: 8,
    border: `2px solid ${STATE_COLOR}`,
    background: "rgba(167,139,250,0.10)",
})

export const pickTitle = style({ fontSize: 13, fontWeight: 600, color: vars.color.text })

export const pickHint = style({ fontSize: 11, lineHeight: 1.6, color: vars.color.textMuted })

// ---- 状態名の入力・編集 ----

export const panel = style({
    padding: "10px 12px",
    borderRadius: 6,
    border: `1px dashed ${STATE_COLOR}`,
    display: "flex",
    flexDirection: "column",
    gap: 8,
    fontSize: 12,
})

export const panelRow = style({ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" })

export const panelSummary = style({ color: vars.color.text })

export const stateRow = style({ display: "flex", alignItems: "center", gap: 6, marginTop: 8 })

export const label = style({ flexShrink: 0, fontSize: 11, color: vars.color.textMuted })

export const input = style({
    flex: 1,
    minWidth: 0,
    padding: "4px 8px",
    fontSize: 12,
    borderRadius: 4,
    border: `1px solid ${vars.color.border}`,
    background: vars.color.canvasBg,
    color: vars.color.text,
    outline: "none",
    ":focus": { borderColor: vars.color.accent },
})

export const linkButton = style({
    padding: 0,
    border: "none",
    background: "none",
    color: vars.color.accent,
    fontSize: 12,
    cursor: "pointer",
    whiteSpace: "nowrap",
    ":disabled": { opacity: 0.4, cursor: "not-allowed" },
})

export const error = style({ margin: 0, fontSize: 12, color: "#ff8a80" })
