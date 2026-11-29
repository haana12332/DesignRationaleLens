import { style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

/** キャンバスとその下（画像の切り替えなど） */
export const wrap = style({ marginTop: 10 })

/** 拡大表示の中では残りの高さいっぱいに広げる */
export const wrapLarge = style({ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", gap: 8 })

export const frame = style({
    position: "relative",
    borderRadius: 6,
    border: `1px solid ${vars.color.border}`,
    background: vars.color.canvasBg,
    overflow: "hidden",
})

export const frameLarge = style({
    flex: 1,
    minHeight: 0,
})

export const svg = style({
    display: "block",
    width: "100%",
    height: "100%",
    cursor: "grab",
    touchAction: "none",
    selectors: { "&:active": { cursor: "grabbing" } },
})

export const placeholder = style({ fill: vars.color.panelBg })

/** 映す対象（状態のコンポーネントなど）の枠 */
export const focus = style({
    fill: "none",
    stroke: "#a78bfa",
    strokeWidth: 2,
    strokeDasharray: "6 4",
    pointerEvents: "none",
})

const buttonBase = {
    width: 26,
    height: 26,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 0,
    borderRadius: 4,
    border: `1px solid ${vars.color.border}`,
    background: vars.color.panelBg,
    color: vars.color.text,
    fontSize: 14,
    cursor: "pointer",
    ":hover": { background: vars.color.hoverBg },
} as const

export const tools = style({
    position: "absolute",
    left: 6,
    bottom: 6,
    display: "flex",
    gap: 4,
})

export const tool = style(buttonBase)

/** 右上の拡大アイコン */
export const expand = style({ ...buttonBase, position: "absolute", top: 6, right: 6, fontSize: 15 })

// ---- 拡大表示（ポップアップ） ----

export const overlay = style({
    position: "fixed",
    inset: 0,
    zIndex: 1500,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "rgba(0, 0, 0, 0.6)",
})

export const dialog = style({
    display: "flex",
    flexDirection: "column",
    gap: 10,
    width: "min(1100px, calc(100vw - 48px))",
    height: "min(800px, calc(100vh - 48px))",
    boxSizing: "border-box",
    padding: 16,
    borderRadius: 8,
    border: `1px solid ${vars.color.border}`,
    background: vars.color.panelBg,
    color: vars.color.text,
    boxShadow: "0 12px 40px rgba(0,0,0,0.5)",
})

export const dialogHeader = style({ display: "flex", alignItems: "center", gap: 12 })

export const dialogTitle = style({ margin: 0, fontSize: 15, fontWeight: 600 })

export const dialogHint = style({ fontSize: 12, color: vars.color.textMuted })

export const close = style({
    ...buttonBase,
    marginLeft: "auto",
    fontSize: 18,
})
