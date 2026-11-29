import { style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

export const footer = style({
    display: "flex",
    alignItems: "center",
    gap: 10,
    marginTop: 6,
    minWidth: 0,
})

export const pager = style({ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 })

export const pagerButton = style({
    width: 26,
    height: 26,
    padding: 0,
    borderRadius: 4,
    border: `1px solid ${vars.color.border}`,
    background: vars.color.panelBg,
    color: vars.color.text,
    fontSize: 16,
    lineHeight: 1,
    cursor: "pointer",
    ":hover": { background: vars.color.hoverBg },
})

export const pagerCount = style({ minWidth: 44, textAlign: "center", fontSize: 12, color: vars.color.textMuted })

export const thumbs = style({ display: "flex", gap: 4, overflowX: "auto", minWidth: 0 })

export const thumb = style({
    flexShrink: 0,
    width: 36,
    height: 28,
    padding: 0,
    borderRadius: 3,
    border: `1px solid ${vars.color.border}`,
    background: vars.color.canvasBg,
    overflow: "hidden",
    cursor: "pointer",
    opacity: 0.6,
    ":hover": { opacity: 1 },
})

export const thumbActive = style({ opacity: 1, borderColor: vars.color.accent, borderWidth: 2 })

export const thumbImage = style({ display: "block", width: "100%", height: "100%", objectFit: "cover" })
