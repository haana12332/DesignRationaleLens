import { globalStyle, style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

/** コンテナ。高さは中身に合わせる（無限キャンバスなのでスクロールはしない） */
export const container = style({
    boxSizing: "border-box",
    width: "100%",
    display: "flex",
    flexDirection: "column",
    color: vars.color.text,
    font: "14px/1.5 system-ui, 'Segoe UI', Roboto, sans-serif",
    // キャンバスは文字を選択できない設定（userSelect: none）なので、設計根拠の文言は選択・コピーできるように戻す
    userSelect: "text",
    WebkitUserSelect: "text",
})

export const header = style({
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "12px 16px 0",
    fontSize: 26,
    fontWeight: 600,
})

export const body = style({ padding: 16 })

export const placeholder = style({ margin: 0, color: vars.color.textMuted, fontSize: 12 })

/** ラベルと値の一覧（2 列） */
export const fields = style({
    margin: 0,
    display: "grid",
    gridTemplateColumns: "88px 1fr",
    rowGap: 8,
    fontSize: 13,
})
globalStyle(`${fields} > dt`, { color: vars.color.textMuted })
globalStyle(`${fields} > dd`, { margin: 0, overflowWrap: "anywhere" })

/** 値を枠に入れて並べる dd（オーバレイの属性） */
export const boxes = style({ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" })

/** コンテナ内の区切り線 */
export const divider = style({ height: 1, margin: "16px 0", background: vars.color.border })

/** リンク線とコンテナをつなぐ引き出し線 */
export const leader = style({
    stroke: vars.color.accent,
    strokeWidth: 1.5,
    strokeDasharray: "4 4",
    vectorEffect: "non-scaling-stroke",
})

export const leaderDot = style({ fill: vars.color.accent })

// ---- 左コンテナ（対象コンポーネント・目的）。Figma のデザインに合わせた並び ----

export const overview = style({ display: "flex", flexDirection: "column" })

export const componentBlock = style({ marginTop: 0 })

export const componentLabel = style({ margin: 0, fontSize: 14, color: vars.color.textMuted })

export const componentName = style({
    margin: "8px 0 0",
    fontSize: 24,
    fontWeight: 700,
    lineHeight: 1.2,
    overflowWrap: "anywhere",
})

export const purposeHeader = style({ display: "flex", alignItems: "center", gap: 6, marginTop: 28 })

export const purposeHeading = style({ margin: 0, fontSize: 20, fontWeight: 700 })

export const purposeEditor = style({ marginTop: 12 })

/** 目的の本文。改行をそのまま出す */
export const purposeText = style({
    margin: "12px 0 0",
    fontSize: 13,
    lineHeight: 1.6,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
})

export const purposeEmpty = style({ color: vars.color.textMuted })
