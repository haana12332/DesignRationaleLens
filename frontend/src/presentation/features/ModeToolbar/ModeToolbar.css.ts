import { globalStyle, style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

export const toolbar = style({
    position: "absolute",
    top: 12,
    left: "50%",
    transform: "translateX(-50%)",
    zIndex: 2,
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: 4,
    borderRadius: 8,
    border: `1px solid ${vars.color.border}`,
    background: vars.color.panelBg,
    boxShadow: "0 4px 16px rgba(0,0,0,0.35)",
})

export const segment = style({
    display: "flex",
    padding: 2,
    borderRadius: 6,
    background: vars.color.canvasBg,
})

export const segmentButton = style({
    height: 26,
    padding: "0 12px",
    border: "none",
    borderRadius: 5,
    background: "transparent",
    color: vars.color.textMuted,
    fontSize: 12,
    whiteSpace: "nowrap",
    cursor: "pointer",
    ":hover": { color: vars.color.text },
})

export const segmentButtonActive = style({
    background: vars.color.panelBg,
    color: vars.color.text,
    boxShadow: `0 0 0 1px ${vars.color.border}`,
})

export const previewButton = style({
    height: 30,
    padding: "0 12px",
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    border: "none",
    borderRadius: 6,
    background: vars.color.accent,
    color: "#fff",
    fontSize: 12,
    fontWeight: 600,
    whiteSpace: "nowrap",
    cursor: "pointer",
    ":hover": { opacity: 0.85 },
    ":disabled": { opacity: 0.4, cursor: "default" },
})

export const divider = style({ width: 1, height: 20, background: vars.color.border })

/** 現在の表示方法を示す読み取り専用ラベル */
export const rationaleViewLabel = style({
    fontSize: 11,
    color: vars.color.textMuted,
    padding: "0 4px",
    whiteSpace: "nowrap",
})

export const iconButton = style({
    width: 30,
    height: 30,
    padding: 0,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    border: "none",
    borderRadius: 6,
    background: "transparent",
    color: vars.color.textMuted,
    cursor: "pointer",
    ":hover": { background: vars.color.hoverBg, color: vars.color.text },
    ":disabled": { opacity: 0.35, cursor: "default", background: "transparent" },
})

export const iconButtonActive = style({
    background: vars.color.selectedBg,
    color: vars.color.accent,
    ":hover": { background: vars.color.selectedStrongBg, color: vars.color.accent },
})

// ?raw で読み込んだ SVG は幅・高さを持たないので、ボタンに合わせる
globalStyle(`${iconButton} > svg`, { width: 30, height: 30, display: "block" })
