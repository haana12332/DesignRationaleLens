import { style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

// ---- グリッドドットの色（JS 側で backgroundImage を組み立てるために export） ----
export const dotColor = vars.color.canvasDot

// ---- レイアウト ----

export const root = style({
    position: "absolute",
    inset: 0,
    overflow: "hidden",
    backgroundColor: vars.color.canvasBg,
    touchAction: "none",
    userSelect: "none",
    cursor: "default",
})

/** レイヤーにホバーしているときのカーソル */
export const rootLayerHovered = style({ cursor: "pointer" })

export const svg = style({
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    display: "block",
})

// ---- SVG 要素 ----

/** svgContent のない GUI 成果物のフォールバック矩形 */
export const element = style({
    fill: vars.color.panelBg,
    stroke: vars.color.border,
    strokeWidth: 1,
})

/** ホバー中レイヤーのアウトライン（fill なし、枠線のみ） */
export const layerHoverOverlay = style({
    fill: "none",
    stroke: vars.color.accent,
    strokeWidth: 1,
    vectorEffect: "non-scaling-stroke",
    pointerEvents: "none",
})

/** 設計根拠が付いたレイヤーの枠線（構造型で設計根拠を見ているとき。ツリーの印と同じ色） */
export const layerRationaleOverlay = style({
    fill: "none",
    stroke: vars.color.rationaleMark,
    strokeWidth: 1.5,
    vectorEffect: "non-scaling-stroke",
    pointerEvents: "none",
})

/** 選択中レイヤーのバウンディングボックス（青い実線） */
export const layerSelectedOverlay = style({
    fill: "none",
    stroke: vars.color.accent,
    strokeWidth: 1.5,
    vectorEffect: "non-scaling-stroke",
    pointerEvents: "none",
})

/** 選択ハンドル（四隅の白い四角。zoom に反比例したサイズで描画） */
export const cornerHandle = style({
    fill: "#ffffff",
    stroke: vars.color.accent,
    strokeWidth: 1,
    vectorEffect: "non-scaling-stroke",
    pointerEvents: "none",
})

/** スマートガイド（兄弟要素とのエッジ一致を示す青い破線） */
export const smartGuide = style({
    stroke: vars.color.accent,
    strokeWidth: 1,
    strokeDasharray: "4 3",
    vectorEffect: "non-scaling-stroke",
    pointerEvents: "none",
})

// ---- ラベル ----

export const label = style({
    position: "absolute",
    transform: "translateY(-100%)",
    paddingBottom: 4,
    fontSize: 11,
    color: vars.color.textMuted,
    whiteSpace: "nowrap",
    pointerEvents: "none",
})

/** ホバー中 or 選択中 Page のラベル（青く光る） */
export const labelActive = style({
    color: vars.color.accent,
    textShadow: `0 0 8px ${vars.color.accent}`,
})

// ---- UI パーツ ----

export const zoom = style({
    position: "absolute",
    right: 12,
    bottom: 12,
    padding: "2px 8px",
    borderRadius: 6,
    border: `1px solid ${vars.color.border}`,
    background: vars.color.panelBg,
    color: vars.color.textMuted,
    fontSize: 12,
    fontVariantNumeric: "tabular-nums",
    pointerEvents: "none",
})
