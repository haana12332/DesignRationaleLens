import { style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

/**
 * 入力パネル。キャンバスの要素をクリックして選べるよう、画面を覆わずに右に固定する
 * （背景を暗くするモーダルにはしない）
 */
export const panel = style({
    position: "fixed",
    top: 56,
    right: 16,
    zIndex: 1000,
    background: vars.color.panelBg,
    border: `1px solid ${vars.color.border}`,
    borderRadius: 8,
    boxShadow: "0 8px 32px rgba(0,0,0,0.45)",
    padding: "16px 20px",
    width: "min(460px, calc(100vw - 32px))",
    maxHeight: "calc(100vh - 72px)",
    overflowY: "auto",
    display: "flex",
    flexDirection: "column",
    gap: 12,
    color: vars.color.text,
    boxSizing: "border-box",
})

/** 対象の要素の表示と「キャンバスで選ぶ」 */
export const elementBox = style({
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    padding: "8px 10px",
    border: `1px solid ${vars.color.border}`,
    borderRadius: 6,
    fontSize: 12,
})

/** 要素を選んでいる最中（キャンバスのクリックを待っている） */
export const elementBoxPicking = style({
    borderColor: vars.color.accent,
    borderStyle: "dashed",
    background: "rgba(13, 153, 255, 0.08)",
})

export const pickingText = style({ color: vars.color.text, fontWeight: 600 })

export const elementName = style({ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 600, minWidth: 0, overflowWrap: "anywhere" })

export const elementLayer = style({
    flexShrink: 0,
    padding: "1px 6px",
    borderRadius: 3,
    border: `1px solid ${vars.color.border}`,
    color: vars.color.textMuted,
    fontSize: 10,
    fontWeight: 400,
})

export const elementEmpty = style({ color: vars.color.textMuted })

export const elementActions = style({ display: "flex", gap: 6, flexShrink: 0 })

export const title = style({
    fontSize: 14,
    fontWeight: "bold",
    margin: 0,
})

export const field = style({
    display: "flex",
    flexDirection: "column",
    gap: 6,
})

export const label = style({
    fontSize: 11,
    color: vars.color.textMuted,
})

export const required = style({
    color: "#f87171",
    marginLeft: 4,
})

export const input = style({
    fontSize: 12,
    padding: "6px 8px",
    borderRadius: 4,
    border: `1px solid ${vars.color.border}`,
    background: vars.color.canvasBg,
    color: vars.color.text,
    fontFamily: "inherit",
    boxSizing: "border-box",
    width: "100%",
})

export const textarea = style([
    input,
    {
        minHeight: 72,
        resize: "vertical",
        lineHeight: 1.6,
    },
])

export const row = style({
    display: "flex",
    gap: 12,
})

export const half = style({
    flex: 1,
    minWidth: 0,
})

/** 画像の貼り付け・ドロップ先 */
export const dropZone = style({
    border: `1px dashed ${vars.color.border}`,
    borderRadius: 6,
    padding: "10px 12px",
    fontSize: 11,
    color: vars.color.textMuted,
    display: "flex",
    flexDirection: "column",
    gap: 8,
    outline: "none",
    selectors: {
        "&:focus": { borderColor: vars.color.accent },
    },
})

export const dropZoneActive = style({
    borderColor: vars.color.accent,
    background: "rgba(255,255,255,0.04)",
})

export const thumbs = style({
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
})

export const thumb = style({
    position: "relative",
    width: 96,
    height: 72,
    borderRadius: 4,
    overflow: "hidden",
    border: `1px solid ${vars.color.border}`,
})

export const thumbImage = style({
    width: "100%",
    height: "100%",
    objectFit: "cover",
    display: "block",
})

export const thumbRemove = style({
    position: "absolute",
    top: 2,
    right: 2,
    width: 18,
    height: 18,
    lineHeight: "16px",
    padding: 0,
    borderRadius: "50%",
    border: "none",
    background: "rgba(0,0,0,0.7)",
    color: "#fff",
    fontSize: 12,
    cursor: "pointer",
})

export const error = style({
    fontSize: 11,
    color: "#f87171",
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
    ":disabled": { opacity: 0.4, cursor: "not-allowed" },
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
