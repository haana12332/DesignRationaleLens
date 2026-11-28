import { style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

export const form = style({
    display: "flex",
    flexDirection: "column",
    gap: 14,
})

export const grid = style({
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
    gap: 14,
})

export const field = style({
    display: "flex",
    flexDirection: "column",
    gap: 6,
})

export const label = style({
    fontSize: 12,
    color: vars.color.textMuted,
})

export const input = style({
    padding: "8px 10px",
    fontSize: 13,
    borderRadius: 4,
    border: `1px solid ${vars.color.border}`,
    background: vars.color.canvasBg,
    color: vars.color.text,
    outline: "none",
    ":focus": { borderColor: vars.color.accent },
})

export const fieldset = style({
    margin: 0,
    padding: 0,
    border: "none",
    display: "flex",
    flexDirection: "column",
    gap: 6,
})

export const radioRow = style({
    display: "flex",
    gap: 20,
    minHeight: 34,
    alignItems: "center",
})

export const radioLabel = style({
    display: "flex",
    alignItems: "center",
    gap: 6,
    fontSize: 13,
    color: vars.color.text,
    cursor: "pointer",
})

export const actions = style({
    display: "flex",
    justifyContent: "flex-end",
})

export const submit = style({
    padding: "8px 18px",
    fontSize: 13,
    fontWeight: "bold",
    borderRadius: 6,
    border: "none",
    background: vars.color.accent,
    color: "#fff",
    cursor: "pointer",
    ":disabled": { opacity: 0.4, cursor: "not-allowed" },
})
