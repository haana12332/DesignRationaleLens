import { style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

export const panel = style({
    display: "flex",
    flexDirection: "column",
    gap: 14,
    padding: "16px 18px",
    marginBottom: 28,
    background: vars.color.panelBg,
    border: `1px solid ${vars.color.border}`,
    borderRadius: 8,
})

export const header = style({
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
})

export const title = style({
    margin: 0,
    fontSize: 13,
    fontWeight: 600,
    color: vars.color.text,
})

export const note = style({
    margin: 0,
    fontSize: 12,
    lineHeight: 1.7,
    color: vars.color.textMuted,
})

export const participantId = style({
    fontSize: 18,
    fontWeight: "bold",
    color: vars.color.text,
})

export const profile = style({
    margin: "4px 0 0",
    fontSize: 12,
    color: vars.color.textMuted,
})

export const progressHeading = style({
    margin: 0,
    fontSize: 12,
    color: vars.color.textMuted,
})

export const progressList = style({
    listStyle: "none",
    margin: 0,
    padding: 0,
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
    gap: 8,
})

export const progressItem = style({
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    padding: "8px 12px",
    borderRadius: 6,
    border: `1px solid ${vars.color.border}`,
    fontSize: 12,
    color: vars.color.text,
})

export const progressName = style({
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
})

const badgeBase = {
    flexShrink: 0,
    padding: "2px 8px",
    borderRadius: 10,
    fontSize: 11,
    fontWeight: 600,
} as const

export const badgeFinished = style({ ...badgeBase, background: "rgba(34,197,94,0.18)", color: "#4ade80" })
export const badgeInProgress = style({ ...badgeBase, background: "rgba(245,158,11,0.18)", color: "#fbbf24" })
export const badgeTodo = style({ ...badgeBase, background: vars.color.hoverBg, color: vars.color.textMuted })

export const endButton = style({
    padding: "8px 16px",
    fontSize: 13,
    fontWeight: "bold",
    borderRadius: 6,
    border: "none",
    background: "#dc2626",
    color: "#fff",
    cursor: "pointer",
    selectors: {
        "&:hover:not(:disabled)": { background: "#b91c1c" },
    },
})

// ---- 終了の確認 ----

export const overlay = style({
    position: "fixed",
    inset: 0,
    background: "rgba(0, 0, 0, 0.55)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1000,
})

export const dialog = style({
    display: "flex",
    flexDirection: "column",
    gap: 14,
    width: "min(420px, calc(100vw - 32px))",
    boxSizing: "border-box",
    padding: 20,
    background: vars.color.panelBg,
    border: `1px solid ${vars.color.border}`,
    borderRadius: 8,
    boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
})

export const warning = style({
    margin: 0,
    padding: "10px 12px",
    borderRadius: 6,
    background: "rgba(239,68,68,0.15)",
    border: "1px solid rgba(239,68,68,0.6)",
    fontSize: 12,
    lineHeight: 1.7,
    color: "#fca5a5",
})

export const dialogActions = style({
    display: "flex",
    justifyContent: "flex-end",
    gap: 8,
})

export const ghostButton = style({
    padding: "6px 14px",
    fontSize: 12,
    borderRadius: 6,
    border: `1px solid ${vars.color.border}`,
    background: "transparent",
    color: vars.color.text,
    cursor: "pointer",
    ":hover": { background: vars.color.hoverBg },
})
