import { style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

export const overlay = style({
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.6)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1000,
})

export const dialog = style({
    background: vars.color.panelBg,
    border: `1px solid ${vars.color.border}`,
    borderRadius: 8,
    padding: "24px 28px",
    minWidth: 360,
    maxWidth: 480,
    display: "flex",
    flexDirection: "column",
    gap: 16,
    color: vars.color.text,
})

export const title = style({
    fontSize: 14,
    fontWeight: "bold",
    margin: 0,
})

export const fileArea = style({
    display: "flex",
    flexDirection: "column",
    gap: 8,
})

export const fileLabel = style({
    fontSize: 12,
    color: vars.color.textMuted,
})

export const previewBox = style({
    background: "rgba(255,255,255,0.05)",
    border: `1px solid ${vars.color.border}`,
    borderRadius: 4,
    padding: "10px 14px",
    fontSize: 12,
    display: "flex",
    flexDirection: "column",
    gap: 4,
})

export const previewRow = style({
    color: vars.color.text,
})

export const actions = style({
    display: "flex",
    justifyContent: "flex-end",
    gap: 8,
    marginTop: 4,
})

export const btnSecondary = style({
    padding: "6px 14px",
    fontSize: 12,
    borderRadius: 4,
    border: `1px solid ${vars.color.border}`,
    background: "transparent",
    color: vars.color.text,
    cursor: "pointer",
    ":hover": { background: vars.color.hoverBg },
})

export const btnPrimary = style({
    padding: "6px 14px",
    fontSize: 12,
    borderRadius: 4,
    border: "none",
    background: vars.color.accent,
    color: "#fff",
    cursor: "pointer",
    ":disabled": { opacity: 0.4, cursor: "not-allowed" },
})

export const statusText = style({
    fontSize: 12,
    color: vars.color.textMuted,
    textAlign: "center",
})

export const errorBanner = style({
    background: "rgba(239,68,68,0.15)",
    border: "1px solid rgba(239,68,68,0.6)",
    borderRadius: 6,
    padding: "10px 14px",
    display: "flex",
    flexDirection: "column",
    gap: 4,
})

export const errorBannerTitle = style({
    fontSize: 12,
    fontWeight: "bold",
    color: "#f87171",
})

export const errorBannerBody = style({
    fontSize: 11,
    color: "#fca5a5",
    wordBreak: "break-all",
})

export const warnBanner = style({
    background: "rgba(245,158,11,0.12)",
    border: "1px solid rgba(245,158,11,0.5)",
    borderRadius: 6,
    padding: "10px 14px",
    display: "flex",
    flexDirection: "column",
    gap: 4,
})

export const warnBannerTitle = style({
    fontSize: 12,
    fontWeight: "bold",
    color: "#fbbf24",
})

export const warnBannerBody = style({
    fontSize: 11,
    color: vars.color.textMuted,
})
