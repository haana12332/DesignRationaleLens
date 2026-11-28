import { style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

const DRAWER_WIDTH = 400

export const fab = style({
    position: "fixed",
    right: 24,
    bottom: 24,
    zIndex: 1100,
    display: "flex",
    alignItems: "center",
    gap: 8,
    height: 44,
    padding: "0 18px",
    borderRadius: 22,
    border: "none",
    background: vars.color.accent,
    color: "#fff",
    fontSize: 13,
    fontWeight: "bold",
    cursor: "pointer",
    boxShadow: "0 4px 16px rgba(0,0,0,0.45)",
    transition: "right 200ms ease",
    ":hover": { filter: "brightness(1.08)" },
})

/** ドロワーが開いているときは、ボタンをドロワーの左に寄せる */
export const fabShifted = style({
    right: DRAWER_WIDTH + 24,
})

export const fabBadge = style({
    minWidth: 18,
    height: 18,
    padding: "0 5px",
    borderRadius: 9,
    background: "#fff",
    color: vars.color.accent,
    fontSize: 11,
    lineHeight: "18px",
    textAlign: "center",
})

export const drawer = style({
    position: "fixed",
    top: 0,
    right: 0,
    bottom: 0,
    width: DRAWER_WIDTH,
    maxWidth: "100vw",
    zIndex: 1090,
    display: "flex",
    flexDirection: "column",
    background: vars.color.panelBg,
    borderLeft: `1px solid ${vars.color.border}`,
    boxShadow: "-8px 0 24px rgba(0,0,0,0.4)",
    color: vars.color.text,
    transform: "translateX(100%)",
    transition: "transform 200ms ease",
    visibility: "hidden",
})

export const drawerOpen = style({
    transform: "translateX(0)",
    visibility: "visible",
})

export const header = style({
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "14px 18px",
    borderBottom: `1px solid ${vars.color.border}`,
})

export const headerTitle = style({
    margin: 0,
    fontSize: 14,
    fontWeight: "bold",
})

export const closeButton = style({
    width: 28,
    height: 28,
    border: "none",
    borderRadius: 4,
    background: "transparent",
    color: vars.color.textMuted,
    fontSize: 18,
    cursor: "pointer",
    ":hover": { background: vars.color.hoverBg, color: vars.color.text },
})

export const body = style({
    flex: 1,
    overflowY: "auto",
    padding: "18px",
    display: "flex",
    flexDirection: "column",
    gap: 16,
})

export const footer = style({
    padding: "14px 18px",
    borderTop: `1px solid ${vars.color.border}`,
    display: "flex",
    flexDirection: "column",
    gap: 8,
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

export const textarea = style([
    input,
    {
        minHeight: 160,
        resize: "vertical",
        lineHeight: 1.6,
        fontFamily: "inherit",
    },
])

export const readonlyValue = style({
    fontSize: 13,
})

export const progress = style({
    fontSize: 12,
    color: vars.color.textMuted,
})

export const progressBar = style({
    height: 4,
    borderRadius: 2,
    background: vars.color.border,
    overflow: "hidden",
})

export const progressFill = style({
    height: "100%",
    background: vars.color.accent,
    transition: "width 200ms ease",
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
})

export const radioLabel = style({
    display: "flex",
    alignItems: "center",
    gap: 6,
    fontSize: 13,
    cursor: "pointer",
})

/** 自信度（5 段階）。1〜5 を横に並べ、数字の下に言葉を出す */
export const confidenceScale = style({
    display: "grid",
    gridTemplateColumns: "repeat(5, 1fr)",
    gap: 4,
})

export const confidenceOption = style({
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 4,
    padding: "8px 2px",
    border: `1px solid ${vars.color.border}`,
    borderRadius: 6,
    cursor: "pointer",
    textAlign: "center",
    ":hover": { background: vars.color.hoverBg },
    selectors: {
        "&:has(input:focus-visible)": { outline: `2px solid ${vars.color.accent}`, outlineOffset: 1 },
    },
})

export const confidenceOptionChecked = style({
    borderColor: vars.color.accent,
    background: "rgba(24, 160, 251, 0.12)",
})

/** ラジオボタン自体は見えなくし、枠全体を押せるようにする（キーボードでは選べる） */
export const confidenceInput = style({
    position: "absolute",
    opacity: 0,
    width: 1,
    height: 1,
    margin: 0,
})

export const confidenceValue = style({ fontSize: 16, fontWeight: "bold" })

export const confidenceText = style({ fontSize: 10, lineHeight: 1.3, color: vars.color.textMuted })

export const questionLabel = style({
    margin: 0,
    fontSize: 12,
    color: vars.color.accent,
    fontWeight: "bold",
})

export const questionText = style({
    margin: 0,
    fontSize: 15,
    lineHeight: 1.7,
    whiteSpace: "pre-wrap",
})

export const note = style({
    margin: 0,
    fontSize: 12,
    color: vars.color.textMuted,
    lineHeight: 1.7,
})

export const btnPrimary = style({
    padding: "10px 14px",
    fontSize: 13,
    fontWeight: "bold",
    borderRadius: 4,
    border: "none",
    background: vars.color.accent,
    color: "#fff",
    cursor: "pointer",
    ":disabled": { opacity: 0.4, cursor: "not-allowed" },
})

export const btnSecondary = style({
    padding: "8px 14px",
    fontSize: 12,
    borderRadius: 4,
    border: `1px solid ${vars.color.border}`,
    background: "transparent",
    color: vars.color.text,
    cursor: "pointer",
    ":hover": { background: vars.color.hoverBg },
    ":disabled": { opacity: 0.4, cursor: "not-allowed" },
})

export const errorBanner = style({
    background: "rgba(239,68,68,0.15)",
    border: "1px solid rgba(239,68,68,0.6)",
    borderRadius: 6,
    padding: "10px 14px",
    fontSize: 12,
    color: "#fca5a5",
    lineHeight: 1.6,
})

export const warnBanner = style({
    background: "rgba(245,158,11,0.12)",
    border: "1px solid rgba(245,158,11,0.5)",
    borderRadius: 6,
    padding: "10px 14px",
    fontSize: 12,
    color: "#fbbf24",
    lineHeight: 1.6,
})
