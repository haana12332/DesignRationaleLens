import { style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

export const panel = style({
    width: 260,
    flexShrink: 0,
    display: "flex",
    flexDirection: "column",
    background: vars.color.panelBg,
    borderLeft: `1px solid ${vars.color.border}`,
    overflowY: "auto",
})

export const header = style({
    padding: "12px 14px 10px",
    borderBottom: `1px solid ${vars.color.border}`,
})

export const headerLabel = style({
    fontSize: 11,
    color: vars.color.textMuted,
    marginBottom: 2,
})

export const headerName = style({
    fontSize: 14,
    fontWeight: 600,
    color: vars.color.text,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
})

export const section = style({
    padding: "12px 14px",
    borderBottom: `1px solid ${vars.color.border}`,
    display: "flex",
    flexDirection: "column",
    gap: 8,
})

export const sectionTitle = style({
    fontSize: 11,
    fontWeight: 600,
    color: vars.color.text,
    letterSpacing: 0.2,
})

export const row = style({
    display: "flex",
    alignItems: "center",
    gap: 8,
})

export const fieldLabel = style({
    width: 64,
    flexShrink: 0,
    fontSize: 11,
    color: vars.color.textMuted,
})

const control = {
    flex: 1,
    minWidth: 0,
    height: 28,
    padding: "0 8px",
    border: `1px solid ${vars.color.border}`,
    borderRadius: 6,
    background: vars.color.canvasBg,
    color: vars.color.text,
    fontSize: 12,
    fontFamily: "inherit",
    ":focus": { outline: "none", borderColor: vars.color.accent },
} as const

export const select = style(control)

export const numberInput = style({
    ...control,
    fontVariantNumeric: "tabular-nums",
    "::placeholder": { color: vars.color.textMuted },
})

export const sizeRow = style({
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 8,
})

export const sizeField = style({
    display: "flex",
    alignItems: "center",
    gap: 6,
})

export const sizeAxis = style({
    fontSize: 11,
    color: vars.color.textMuted,
    width: 10,
})

export const checkboxRow = style({
    display: "flex",
    alignItems: "center",
    gap: 8,
    fontSize: 12,
    color: vars.color.text,
    cursor: "pointer",
})

export const hint = style({
    fontSize: 11,
    lineHeight: 1.6,
    color: vars.color.textMuted,
})

export const emptyHint = style({
    padding: "16px 14px",
    fontSize: 12,
    lineHeight: 1.7,
    color: vars.color.textMuted,
})

export const removeButton = style({
    alignSelf: "flex-start",
    padding: "2px 6px",
    border: "none",
    borderRadius: 4,
    background: "none",
    color: vars.color.textMuted,
    fontSize: 11,
    cursor: "pointer",
    ":hover": { color: "#ff6b6b", background: vars.color.hoverBg },
})

export const previewButton = style({
    height: 30,
    border: "none",
    borderRadius: 6,
    background: vars.color.accent,
    color: "#fff",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
    ":hover": { opacity: 0.85 },
})

// ---- オーバレイの設定 ----

export const overlaySettings = style({
    display: "flex",
    flexDirection: "column",
    gap: 8,
})

/** テキスト入力（トリガーの補足など） */
export const textInput = style({
    ...control,
    "::placeholder": { color: vars.color.textMuted },
})

/** 消失の項目の補足（秒数・閉じるボタンのレイヤー）。チェックボックスの分だけ右に寄せる */
export const dismissDetail = style({
    marginTop: 4,
    marginLeft: 22,
    width: "calc(100% - 22px)",
})

export const secondsInput = style({
    flex: "none",
    width: 56,
})

/** 変えられない値（コンテキストの保持） */
export const fixedValue = style({
    flex: 1,
    height: 28,
    display: "flex",
    alignItems: "center",
    padding: "0 8px",
    borderRadius: 6,
    background: vars.color.hoverBg,
    color: vars.color.text,
    fontSize: 12,
    cursor: "help",
})

export const dismissGroup = style({
    display: "flex",
    alignItems: "flex-start",
    gap: 8,
})

export const dismissList = style({
    flex: 1,
    display: "flex",
    flexDirection: "column",
    gap: 6,
    minWidth: 0,
    paddingTop: 2,
})

export const secondsRow = style({
    display: "flex",
    alignItems: "center",
    gap: 6,
    whiteSpace: "nowrap",
    fontSize: 11,
    color: vars.color.textMuted,
})

// ---- オーバレイの表示場所 ----

export const positionGroup = style({
    display: "flex",
    alignItems: "flex-start",
    gap: 8,
})

export const positionBody = style({
    flex: 1,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: 6,
})

/** 3 × 3 の格子（中段は中央だけ） */
export const positionGrid = style({
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: 3,
})

export const positionCell = style({
    height: 24,
    padding: 0,
    borderRadius: 4,
    border: `1px solid ${vars.color.border}`,
    background: vars.color.canvasBg,
    color: vars.color.textMuted,
    fontSize: 10,
    cursor: "pointer",
    ":hover": { borderColor: vars.color.accent, color: vars.color.text },
})

export const positionCellActive = style({
    borderColor: vars.color.accent,
    background: vars.color.accent,
    color: "#fff",
    ":hover": { color: "#fff" },
})
