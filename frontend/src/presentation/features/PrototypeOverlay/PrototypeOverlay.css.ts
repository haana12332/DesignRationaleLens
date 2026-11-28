import { style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

const base = {
    vectorEffect: "non-scaling-stroke",
    pointerEvents: "none",
} as const

/** 画面遷移・オーバレイが付いたレイヤー（ホットスポット） */
export const hotspot = style({
    ...base,
    fill: "rgba(24, 160, 251, 0.12)",
    stroke: vars.color.accent,
    strokeWidth: 1,
})

export const hotspotSelected = style({
    fill: "rgba(24, 160, 251, 0.22)",
    strokeWidth: 2,
})

/** 遷移を表す矢印 */
export const connector = style({
    ...base,
    fill: "none",
    stroke: vars.color.accent,
    strokeWidth: 2,
})

/** 選択中のリンク */
export const connectorSelected = style({ strokeWidth: 3.5 })

/** リンク線のクリック判定（見えない太線。ホバーで薄く光る） */
export const connectorHit = style({
    fill: "none",
    stroke: "transparent",
    strokeWidth: 14,
    vectorEffect: "non-scaling-stroke",
    pointerEvents: "stroke",
    cursor: "pointer",
    ":hover": { stroke: "rgba(24, 160, 251, 0.25)" },
})

/** 同じページ内のスクロール移動（破線） */
export const connectorScroll = style({
    strokeDasharray: "6 4",
})

export const arrowHead = style({
    fill: vars.color.accent,
    pointerEvents: "none",
})

/** 表示枠（プレビューで見える範囲） */
export const viewportFrame = style({
    ...base,
    fill: "none",
    stroke: "#f24e1e",
    strokeWidth: 1,
    strokeDasharray: "5 4",
})

/** スクロール時に固定されるレイヤー */
export const fixedLayer = style({
    ...base,
    fill: "rgba(151, 71, 255, 0.10)",
    stroke: "#9747ff",
    strokeWidth: 1,
    strokeDasharray: "3 3",
})

export const tagText = style({
    fill: "#ffffff",
    fontFamily: "inherit",
    pointerEvents: "none",
})

/** オーバレイ（重ねる UI）への矢印。画面遷移と見分けられるよう、緑の細かい破線にする */
export const OVERLAY_COLOR = "#14ae5c"

export const connectorOverlay = style({
    stroke: OVERLAY_COLOR,
    strokeDasharray: "2 4",
})

export const arrowHeadOverlay = style({
    fill: OVERLAY_COLOR,
})

/** それだけでスクロールするコンポーネントの色 */
export const SCROLL_COLOR = "#f59e0b"

export const scrollLayer = style({
    fill: "rgba(245, 158, 11, 0.06)",
    stroke: SCROLL_COLOR,
    strokeWidth: 1.5,
    strokeDasharray: "6 4",
    vectorEffect: "non-scaling-stroke",
    pointerEvents: "none",
})
