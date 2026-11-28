import { style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

export const page = style({
    height: "100%",
    display: "flex",
    flexDirection: "column",
    background: vars.color.canvasBg,
    color: vars.color.text,
})

export const main = style({ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" })

/** 閲覧ビュー */
export const viewer = style({ flex: 1, overflowY: "auto" })

export const article = style({
    maxWidth: 860,
    margin: "0 auto",
    padding: "32px 40px 64px",
    "@media": { "screen and (max-width: 720px)": { padding: "20px 16px 48px" } },
})

export const articleHeader = style({
    display: "flex",
    flexWrap: "wrap",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 24,
    paddingBottom: 16,
    borderBottom: `1px solid ${vars.color.border}`,
})

export const articleTitleBlock = style({ flex: "1 1 240px", minWidth: 0 })

export const articleActions = style({ display: "flex", gap: 8, flexShrink: 0 })

export const articleTitle = style({
    margin: 0,
    fontSize: 26,
    fontWeight: 700,
    lineHeight: 1.3,
    wordBreak: "break-word",
})

export const articleMeta = style({ marginTop: 6, fontSize: 12, color: vars.color.textMuted })

// ---- 編集 ----

export const editorBar = style({
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "10px 16px",
    borderBottom: `1px solid ${vars.color.border}`,
    background: vars.color.panelBg,
})

export const titleInput = style({
    flex: 1,
    minWidth: 0,
    height: 34,
    padding: "0 10px",
    border: `1px solid ${vars.color.border}`,
    borderRadius: 6,
    background: vars.color.canvasBg,
    color: vars.color.text,
    fontSize: 15,
    fontWeight: 600,
    fontFamily: "inherit",
    ":focus": { outline: "none", borderColor: vars.color.accent },
})

export const dirtyMark = style({ fontSize: 11, color: "#ffb84d", whiteSpace: "nowrap" })

export const split = style({
    flex: 1,
    minHeight: 0,
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    "@media": { "screen and (max-width: 900px)": { gridTemplateColumns: "1fr", gridTemplateRows: "1fr 1fr" } },
})

export const pane = style({ minHeight: 0, display: "flex", flexDirection: "column" })

export const paneLabel = style({
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    minHeight: 30,
    padding: "4px 16px",
    fontSize: 11,
    color: vars.color.textMuted,
    borderBottom: `1px solid ${vars.color.border}`,
})

export const textarea = style({
    flex: 1,
    minHeight: 0,
    padding: "16px",
    border: "none",
    borderRight: `1px solid ${vars.color.border}`,
    background: vars.color.canvasBg,
    color: vars.color.text,
    fontSize: 13,
    lineHeight: 1.7,
    fontFamily: "ui-monospace, SFMono-Regular, Consolas, monospace",
    resize: "none",
    outline: "none",
    tabSize: 2,
})

export const preview = style({ flex: 1, overflowY: "auto", padding: "16px 24px" })

// ---- ボタン・その他 ----

const buttonBase = {
    height: 30,
    padding: "0 12px",
    borderRadius: 6,
    fontSize: 12,
    cursor: "pointer",
    whiteSpace: "nowrap",
    ":disabled": { opacity: 0.4, cursor: "default" },
} as const

export const primaryButton = style({
    ...buttonBase,
    border: "none",
    background: vars.color.accent,
    color: "#fff",
    fontWeight: 600,
    ":hover": { opacity: 0.85 },
})

export const ghostButton = style({
    ...buttonBase,
    border: `1px solid ${vars.color.border}`,
    background: "transparent",
    color: vars.color.text,
    ":hover": { background: vars.color.hoverBg },
})

export const dangerButton = style({
    ...buttonBase,
    border: `1px solid ${vars.color.border}`,
    background: "transparent",
    color: "#ff8a80",
    ":hover": { background: "rgba(198, 40, 40, 0.15)" },
})

export const message = style({
    margin: "auto",
    padding: 24,
    textAlign: "center",
    fontSize: 13,
    lineHeight: 1.8,
    color: vars.color.textMuted,
})

export const errorBanner = style({
    flexShrink: 0,
    padding: "8px 16px",
    background: "#3b1416",
    borderBottom: "1px solid #6b1d22",
    color: "#ffb4ab",
    fontSize: 12,
})

// ---- 画像の挿入 ----
export const paneButton = style({
    padding: "3px 10px",
    fontSize: 11,
    borderRadius: 4,
    border: `1px solid ${vars.color.border}`,
    background: "transparent",
    color: vars.color.text,
    cursor: "pointer",
    ":hover": { background: vars.color.hoverBg },
})

/** 画像をドラッグして重ねているとき */
export const textareaDragOver = style({
    outline: `2px dashed ${vars.color.accent}`,
    outlineOffset: -6,
    background: vars.color.selectedBg,
})
