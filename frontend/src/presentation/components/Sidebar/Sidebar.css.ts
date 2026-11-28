import { style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

/** 狭い画面ではサイドバーを本体の上に積む（親の並びも column にすること: sidebarLayout） */
export const narrow = "screen and (max-width: 720px)"

/** サイドバー + 本体を横に並べる親。狭い画面では縦に積む */
export const sidebarLayout = style({
    flex: 1,
    minHeight: 0,
    display: "flex",
    "@media": { [narrow]: { flexDirection: "column" } },
})

export const sidebar = style({
    width: 260,
    flexShrink: 0,
    display: "flex",
    flexDirection: "column",
    background: vars.color.panelBg,
    borderRight: `1px solid ${vars.color.border}`,
    "@media": {
        [narrow]: { width: "auto", maxHeight: 200, borderRight: "none", borderBottom: `1px solid ${vars.color.border}` },
    },
})

export const header = style({
    padding: 12,
    borderBottom: `1px solid ${vars.color.border}`,
})

export const actionButton = style({
    width: "100%",
    height: 30,
    padding: "0 12px",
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

export const list = style({ flex: 1, overflowY: "auto", padding: "6px 0" })

export const item = style({
    display: "flex",
    alignItems: "center",
    gap: 8,
    width: "100%",
    boxSizing: "border-box",
    padding: "8px 14px",
    border: "none",
    background: "none",
    color: vars.color.text,
    textAlign: "left",
    cursor: "pointer",
    userSelect: "none",
    ":hover": { background: vars.color.hoverBg },
    ":focus-visible": { outline: `2px solid ${vars.color.accent}`, outlineOffset: -2 },
})

export const itemActive = style({
    background: vars.color.selectedBg,
    ":hover": { background: vars.color.selectedStrongBg },
})

/** 選択中の項目に関係する項目（例: 選択中レイヤーの子） */
export const itemRelated = style({
    background: "rgba(24, 160, 251, 0.07)",
})

export const itemStatic = style({ cursor: "default" })

export const itemBody = style({ flex: 1, minWidth: 0 })

export const itemTitle = style({
    fontSize: 13,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
})

/** 判断型の設計根拠が付いた項目の名前（構造型で設計根拠を見ているとき）。文字色だけを変える */
export const itemTitleMarked = style({ color: vars.color.rationaleMark })

/** ツリーの開閉トグル（右向き／下向きの矢印） */
export const toggleButton = style({
    width: 16,
    height: 16,
    flexShrink: 0,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    marginRight: -4,
    padding: 0,
    border: "none",
    borderRadius: 3,
    background: "transparent",
    color: vars.color.textMuted,
    cursor: "pointer",
    ":hover": { color: vars.color.text, background: vars.color.hoverBg },
    ":focus-visible": { outline: `1px solid ${vars.color.accent}` },
})

export const toggleArrow = style({
    display: "inline-block",
    fontSize: 7,
    lineHeight: 1,
    transition: "transform 0.1s ease",
})

export const toggleArrowExpanded = style([toggleArrow, { transform: "rotate(90deg)" }])

/** 子を持たない項目で、矢印の幅だけ空ける */
export const toggleSpacer = style({ width: 16, flexShrink: 0, marginRight: -4 })

export const itemMeta = style({ marginTop: 2, fontSize: 11, color: vars.color.textMuted })

export const itemSide = style({ flexShrink: 0, display: "flex", alignItems: "center", gap: 4 })

/** ホバー中・選択中だけ見せる操作（削除ボタンなど） */
export const itemActions = style({
    flexShrink: 0,
    display: "none",
    alignItems: "center",
    gap: 4,
    selectors: {
        [`${item}:hover &, ${itemActive} &, ${item}:focus-within &`]: { display: "flex" },
    },
})

export const iconButton = style({
    width: 20,
    height: 20,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 0,
    border: "none",
    borderRadius: 4,
    background: "transparent",
    color: vars.color.textMuted,
    fontSize: 12,
    cursor: "pointer",
    ":hover": { background: "rgba(220, 38, 38, 0.2)", color: "#f87171" },
})

export const empty = style({
    padding: "12px 16px",
    fontSize: 12,
    lineHeight: 1.7,
    color: vars.color.textMuted,
})
