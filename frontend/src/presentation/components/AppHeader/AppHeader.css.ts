import { style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

const narrow = "screen and (max-width: 720px)"

export const header = style({
    height: 48,
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    gap: 16,
    padding: "0 16px",
    background: vars.color.panelBg,
    borderBottom: `1px solid ${vars.color.border}`,
    color: vars.color.text,
    // ページ側の font 指定に左右されず、どのページでも同じ見た目にする
    font: "14px/1.4 system-ui, 'Segoe UI', Roboto, sans-serif",
    "@media": { [narrow]: { gap: 8, padding: "0 10px" } },
})

export const brand = style({
    display: "flex",
    alignItems: "baseline",
    gap: 6,
    minWidth: 0,
    flexShrink: 1,
    color: vars.color.text,
    textDecoration: "none",
    whiteSpace: "nowrap",
})

export const brandName = style({
    fontSize: 13,
    fontWeight: 600,
    letterSpacing: "-0.01em",
    "@media": { [narrow]: { display: "none" } },
})

export const projectName = style({
    fontSize: 12,
    color: vars.color.textMuted,
    overflow: "hidden",
    textOverflow: "ellipsis",
    maxWidth: 200,
    "@media": { [narrow]: { display: "none" } },
})

export const nav = style({
    display: "flex",
    alignItems: "center",
    gap: 2,
    padding: 2,
    borderRadius: 7,
    background: vars.color.canvasBg,
})

export const navItem = style({
    height: 28,
    padding: "0 12px",
    display: "inline-flex",
    alignItems: "center",
    border: "none",
    borderRadius: 5,
    background: "transparent",
    color: vars.color.textMuted,
    fontSize: 12,
    textDecoration: "none",
    whiteSpace: "nowrap",
    cursor: "pointer",
    ":hover": { color: vars.color.text },
    "@media": { [narrow]: { padding: "0 8px" } },
})

export const navItemActive = style({
    background: vars.color.panelBg,
    color: vars.color.text,
    boxShadow: `0 0 0 1px ${vars.color.border}`,
})

export const navItemDisabled = style({
    opacity: 0.35,
    cursor: "default",
    ":hover": { color: vars.color.textMuted },
})

export const spacer = style({ flex: 1 })

export const actions = style({ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 })
