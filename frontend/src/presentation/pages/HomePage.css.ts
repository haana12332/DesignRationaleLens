import { style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

// ----------------------------------------------------------------
// ページ全体
// ----------------------------------------------------------------
export const page = style({
    display: "flex",
    flexDirection: "column",
    height: "100vh",
    background: vars.color.canvasBg,
    color: vars.color.text,
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Inter', sans-serif",
    fontSize: 13,
})

// ----------------------------------------------------------------
// ボタン
// ----------------------------------------------------------------
export const primaryButton = style({
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    padding: "5px 12px",
    background: vars.color.accent,
    color: "#fff",
    border: "none",
    borderRadius: 6,
    fontSize: 12,
    fontWeight: 500,
    cursor: "pointer",
    lineHeight: "20px",
    selectors: {
        "&:hover:not(:disabled)": { opacity: 0.88 },
        "&:active:not(:disabled)": { opacity: 0.76 },
        "&:disabled": { opacity: 0.4, cursor: "not-allowed" },
    },
})

export const ghostButton = style({
    padding: "5px 12px",
    background: "transparent",
    color: vars.color.textMuted,
    border: `1px solid ${vars.color.border}`,
    borderRadius: 6,
    fontSize: 12,
    cursor: "pointer",
    lineHeight: "20px",
    selectors: {
        "&:hover": { color: vars.color.text, borderColor: vars.color.text },
    },
})

// ----------------------------------------------------------------
// メインコンテンツ
// ----------------------------------------------------------------
export const content = style({
    flex: 1,
    padding: "28px 32px",
    overflow: "auto",
})

export const sectionLabel = style({
    fontSize: 11,
    fontWeight: 600,
    color: vars.color.textMuted,
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    marginBottom: 16,
})

// ----------------------------------------------------------------
// プロジェクトグリッド
// ----------------------------------------------------------------
export const projectGrid = style({
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(192px, 1fr))",
    gap: 12,
})

export const projectCard = style({
    display: "flex",
    flexDirection: "column",
    gap: 6,
    padding: "12px 14px",
    background: vars.color.panelBg,
    border: `1px solid ${vars.color.border}`,
    borderRadius: 8,
    cursor: "pointer",
    transition: "border-color 0.12s",
    selectors: {
        "&:hover": { borderColor: vars.color.accent },
    },
})

export const projectName = style({
    fontSize: 13,
    fontWeight: 500,
    color: vars.color.text,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
})

export const projectDate = style({
    fontSize: 11,
    color: vars.color.textMuted,
})

// ----------------------------------------------------------------
// 空状態 / ロード中
// ----------------------------------------------------------------
export const emptyState = style({
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: "80px 0",
})

export const mutedText = style({
    fontSize: 13,
    color: vars.color.textMuted,
})

// ----------------------------------------------------------------
// モーダル
// ----------------------------------------------------------------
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
    width: "min(400px, calc(100vw - 32px))",
    boxSizing: "border-box",
    padding: 20,
    background: vars.color.panelBg,
    border: `1px solid ${vars.color.border}`,
    borderRadius: 8,
    boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
})

export const dialogTitle = style({
    fontSize: 13,
    fontWeight: 600,
    color: vars.color.text,
})

export const input = style({
    width: "100%",
    padding: "7px 10px",
    background: vars.color.canvasBg,
    border: `1px solid ${vars.color.border}`,
    borderRadius: 6,
    color: vars.color.text,
    fontSize: 13,
    outline: "none",
    boxSizing: "border-box",
    selectors: {
        "&:focus": {
            borderColor: vars.color.accent,
            boxShadow: `0 0 0 2px rgba(24,160,251,0.25)`,
        },
    },
})

// ---- 設計根拠の表示方法 ----

export const viewFieldset = style({
    display: "flex",
    flexDirection: "column",
    gap: 8,
    margin: 0,
    padding: 0,
    border: "none",
})

export const viewLegend = style({
    padding: 0,
    marginBottom: 8,
    fontSize: 12,
    color: vars.color.textMuted,
})

export const viewOption = style({
    display: "flex",
    alignItems: "flex-start",
    gap: 10,
    padding: "10px 12px",
    border: `1px solid ${vars.color.border}`,
    borderRadius: 6,
    cursor: "pointer",
    selectors: {
        "&:hover": { borderColor: vars.color.textMuted },
        "&[data-checked]": { borderColor: vars.color.accent, background: "rgba(24,160,251,0.08)" },
    },
})

export const viewText = style({ display: "flex", flexDirection: "column", gap: 4 })

export const viewName = style({
    display: "flex",
    alignItems: "center",
    gap: 6,
    fontSize: 13,
    fontWeight: 600,
    color: vars.color.text,
})

export const viewSoon = style({
    padding: "1px 6px",
    borderRadius: 4,
    background: vars.color.border,
    color: vars.color.textMuted,
    fontSize: 10,
    fontWeight: 500,
})

export const viewDescription = style({
    fontSize: 11,
    lineHeight: 1.5,
    color: vars.color.textMuted,
})

export const viewNote = style({
    margin: 0,
    fontSize: 11,
    color: vars.color.textMuted,
})

/** プロジェクトカードの表示方法 */
export const viewBadge = style({
    alignSelf: "flex-start",
    padding: "1px 6px",
    borderRadius: 4,
    border: `1px solid ${vars.color.border}`,
    color: vars.color.textMuted,
    fontSize: 10,
    selectors: {
        "&[data-view='timeline']": { borderColor: "#9747ff", color: "#c4a1ff" },
    },
})

export const dialogActions = style({
    display: "flex",
    justifyContent: "flex-end",
    gap: 8,
})

// ---- 表示方法選択モーダル ----

export const viewSelectLabel = style({
    margin: 0,
    fontSize: 12,
    color: vars.color.textMuted,
})

export const viewSelectGrid = style({
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 10,
})

export const viewSelectCard = style({
    display: "flex",
    flexDirection: "column",
    gap: 6,
    padding: "14px 16px",
    background: vars.color.canvasBg,
    border: `1px solid ${vars.color.border}`,
    borderRadius: 8,
    color: vars.color.text,
    textAlign: "left",
    cursor: "pointer",
    selectors: {
        "&:hover": { borderColor: vars.color.accent, background: vars.color.selectedBg },
    },
})

export const viewSelectName = style({
    fontSize: 13,
    fontWeight: 600,
    color: vars.color.text,
})

export const viewSelectDesc = style({
    fontSize: 11,
    lineHeight: 1.5,
    color: vars.color.textMuted,
})

// 後方互換（旧 button クラスを参照しているコードがあれば残す）
export const button = primaryButton
export const container = page

// ----------------------------------------------------------------
// プロジェクトの削除
// ----------------------------------------------------------------
export const projectCardHeader = style({
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    minWidth: 0,
})

export const deleteIconButton = style({
    flexShrink: 0,
    width: 24,
    height: 24,
    padding: 0,
    border: "none",
    borderRadius: 4,
    background: "transparent",
    color: vars.color.textMuted,
    fontSize: 13,
    cursor: "pointer",
    opacity: 0,
    transition: "opacity 0.12s",
    selectors: {
        [`${projectCard}:hover &, &:focus-visible`]: { opacity: 1 },
        "&:hover": { background: "rgba(239,68,68,0.18)", color: "#f87171" },
    },
})

export const deleteMessage = style({
    margin: 0,
    fontSize: 12,
    lineHeight: 1.7,
    color: vars.color.textMuted,
})

export const deleteWarning = style({
    margin: 0,
    padding: "10px 12px",
    borderRadius: 6,
    background: "rgba(239,68,68,0.15)",
    border: "1px solid rgba(239,68,68,0.6)",
    fontSize: 12,
    lineHeight: 1.7,
    color: "#fca5a5",
})

export const dangerButton = style({
    padding: "6px 14px",
    fontSize: 12,
    borderRadius: 6,
    border: "none",
    background: "#dc2626",
    color: "#fff",
    cursor: "pointer",
    selectors: {
        "&:hover:not(:disabled)": { background: "#b91c1c" },
        "&:disabled": { opacity: 0.5, cursor: "not-allowed" },
    },
})
