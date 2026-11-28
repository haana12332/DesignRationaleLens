import { style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

export const panel = style({
    width: 280,
    flexShrink: 0,
    display: "flex",
    flexDirection: "column",
    background: vars.color.panelBg,
    borderLeft: `1px solid ${vars.color.border}`,
    color: vars.color.text,
    overflow: "hidden",
    "@media": {
        "screen and (max-width: 720px)": { width: "100%", maxHeight: 280, borderLeft: "none", borderTop: `1px solid ${vars.color.border}` },
    },
})

export const header = style({
    padding: "12px 14px 10px",
    borderBottom: `1px solid ${vars.color.border}`,
})

export const layerLabel = style({ margin: "0 0 2px", fontSize: 11 })

export const nodeName = style({
    margin: 0,
    fontSize: 14,
    fontWeight: 600,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
})

export const kind = style({
    marginLeft: 6,
    padding: "1px 6px",
    borderRadius: 4,
    background: vars.color.canvasBg,
    color: vars.color.textMuted,
    fontSize: 10,
    fontWeight: 500,
    verticalAlign: "middle",
})

export const body = style({ flex: 1, overflowY: "auto", paddingBottom: 12 })

export const section = style({
    padding: "10px 14px 4px",
    borderBottom: `1px solid ${vars.color.border}`,
    selectors: { "&:last-child": { borderBottom: "none" } },
})

export const sectionTitle = style({ margin: "0 0 6px", fontSize: 11, fontWeight: 600, color: vars.color.textMuted })

export const row = style({
    display: "grid",
    gridTemplateColumns: "92px 1fr",
    gap: 8,
    padding: "4px 0",
    fontSize: 12,
    lineHeight: 1.5,
})

export const label = style({ color: vars.color.textMuted, cursor: "help" })

export const value = style({ minWidth: 0, overflowWrap: "anywhere" })

export const code = style({
    display: "block",
    fontFamily: "ui-monospace, SFMono-Regular, Consolas, monospace",
    fontSize: 11,
    color: vars.color.textMuted,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
})

export const paint = style({ display: "flex", alignItems: "center", gap: 6 })

export const swatch = style({
    width: 14,
    height: 14,
    flexShrink: 0,
    borderRadius: 3,
    boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.2)",
})

export const muted = style({ color: vars.color.textMuted })

export const sourceLink = style({ display: "block", marginTop: 2, fontSize: 11, color: vars.color.accent })

export const message = style({ margin: 0, padding: "14px", fontSize: 12, color: vars.color.textMuted, lineHeight: 1.6 })

export const errorMessage = style([message, { color: "#ff8a80" }])
