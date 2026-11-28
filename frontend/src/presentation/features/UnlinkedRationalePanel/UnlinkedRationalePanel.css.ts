import { style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

export const panel = style({
    display: "flex",
    flexDirection: "column",
    gap: 0,
    borderTop: `1px solid ${vars.color.border}`,
})

export const header = style({
    padding: "8px 12px",
    fontSize: 11,
    fontWeight: "bold",
    color: vars.color.textMuted,
    letterSpacing: "0.05em",
})

export const list = style({
    display: "flex",
    flexDirection: "column",
    maxHeight: 240,
    overflowY: "auto",
})

export const item = style({
    display: "flex",
    flexDirection: "column",
    gap: 2,
    padding: "7px 12px",
    borderBottom: `1px solid ${vars.color.border}`,
    cursor: "pointer",
    ":hover": { background: vars.color.hoverBg },
})

export const typeLabel = style({
    fontSize: 10,
    color: vars.color.accent,
    fontWeight: "bold",
})

export const itemContent = style({
    fontSize: 12,
    color: vars.color.text,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
})

export const emptyNote = style({
    padding: "10px 12px",
    fontSize: 12,
    color: vars.color.textMuted,
})
