import { globalStyle, keyframes, style, styleVariants } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

// ---- 画面全体 ----

export const root = style({
    position: "fixed",
    inset: 0,
    display: "flex",
    flexDirection: "column",
    background: "#141414",
    color: vars.color.text,
})

export const topBar = style({
    height: 44,
    flexShrink: 0,
    display: "grid",
    gridTemplateColumns: "1fr auto 1fr",
    alignItems: "center",
    padding: "0 12px",
    background: vars.color.panelBg,
    borderBottom: `1px solid ${vars.color.border}`,
    fontSize: 12,
})

export const topLeft = style({ display: "flex", alignItems: "center", gap: 8 })
export const topRight = style({ display: "flex", alignItems: "center", gap: 6, justifyContent: "flex-end" })

export const pageTitle = style({
    fontSize: 13,
    fontWeight: 600,
    whiteSpace: "nowrap",
})

export const pageMeta = style({
    marginLeft: 8,
    fontSize: 11,
    fontWeight: 400,
    color: vars.color.textMuted,
})

export const barButton = style({
    height: 28,
    padding: "0 10px",
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    border: `1px solid ${vars.color.border}`,
    borderRadius: 6,
    background: "transparent",
    color: vars.color.text,
    fontSize: 12,
    textDecoration: "none",
    cursor: "pointer",
    ":hover": { background: vars.color.hoverBg },
    ":disabled": { opacity: 0.4, cursor: "default" },
})

export const barButtonActive = style({
    borderColor: vars.color.accent,
    background: vars.color.selectedBg,
    color: vars.color.accent,
})

export const stage = style({
    flex: 1,
    minHeight: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
})

export const bottomHint = style({
    flexShrink: 0,
    padding: "8px 0 12px",
    textAlign: "center",
    fontSize: 11,
    color: vars.color.textMuted,
})

export const message = style({
    margin: "auto",
    textAlign: "center",
    fontSize: 13,
    lineHeight: 1.8,
    color: vars.color.textMuted,
})

// ---- 端末の枠 ----

export const device = style({
    position: "relative",
    flexShrink: 0,
    overflow: "hidden",
    borderRadius: 6,
    background: "#fff",
    boxShadow: "0 0 0 1px rgba(255,255,255,0.08), 0 12px 48px rgba(0,0,0,0.6)",
})

export const deviceInner = style({
    position: "absolute",
    left: 0,
    top: 0,
    transformOrigin: "0 0",
})

// ---- ページ切り替えアニメーション ----

const fadeIn = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
const slideFromRight = keyframes({ from: { transform: "translateX(100%)" }, to: { transform: "translateX(0)" } })
const slideFromLeft = keyframes({ from: { transform: "translateX(-100%)" }, to: { transform: "translateX(0)" } })

export const layer = style({
    position: "absolute",
    inset: 0,
    background: "#fff",
})

export const enter = styleVariants({
    instant: {},
    dissolve: { animation: `${fadeIn} 300ms ease-out both` },
    slide_left: { animation: `${slideFromRight} 350ms cubic-bezier(0.2, 0.8, 0.2, 1) both` },
    slide_right: { animation: `${slideFromLeft} 350ms cubic-bezier(0.2, 0.8, 0.2, 1) both` },
})

// ---- オーバレイ ----

const overlayFade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
const overlaySlideUp = keyframes({ from: { transform: "translateY(100%)" }, to: { transform: "translateY(0)" } })
const overlayPop = keyframes({
    "0%": { opacity: 0, transform: "scale(0.85)" },
    "70%": { opacity: 1, transform: "scale(1.03)" },
    "100%": { opacity: 1, transform: "scale(1)" },
})

/** オーバレイ 1 つ分の重なり。背景がないときは後ろの画面を操作できるよう、自分は押せない */
export const overlayRoot = style({
    position: "absolute",
    inset: 0,
    pointerEvents: "none",
})

/** 背景（オーバレイの外）を押すと閉じるときの、透明な受け皿 */
export const overlayBackdrop = style({
    position: "absolute",
    inset: 0,
    pointerEvents: "auto",
    background: "transparent",
})

export const overlayBox = style({
    position: "absolute",
    pointerEvents: "auto",
    boxShadow: "0 8px 32px rgba(0, 0, 0, 0.35)",
})

export const overlayEnter = styleVariants({
    fade_in: { animation: `${overlayFade} 250ms ease-out both` },
    slide_in: { animation: `${overlaySlideUp} 320ms cubic-bezier(0.2, 0.8, 0.2, 1) both` },
    popup: { animation: `${overlayPop} 280ms cubic-bezier(0.2, 0.8, 0.2, 1) both` },
})

/** 閉じるボタンのレイヤーを決めていないときに付ける × */
export const overlayClose = style({
    position: "absolute",
    top: 6,
    right: 6,
    width: 26,
    height: 26,
    borderRadius: 13,
    border: "none",
    background: "rgba(0, 0, 0, 0.6)",
    color: "#fff",
    fontSize: 15,
    lineHeight: "26px",
    padding: 0,
    cursor: "pointer",
})

// ---- 上部のバーのメニュー（システムイベント） ----

export const menuAnchor = style({ position: "relative" })

export const menu = style({
    position: "absolute",
    top: "calc(100% + 4px)",
    right: 0,
    zIndex: 10,
    minWidth: 240,
    padding: 4,
    display: "flex",
    flexDirection: "column",
    background: vars.color.panelBg,
    border: `1px solid ${vars.color.border}`,
    borderRadius: 8,
    boxShadow: "0 8px 24px rgba(0, 0, 0, 0.5)",
})

export const menuItem = style({
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 2,
    padding: "8px 10px",
    border: "none",
    borderRadius: 6,
    background: "transparent",
    color: vars.color.text,
    fontSize: 12,
    textAlign: "left",
    cursor: "pointer",
    ":hover": { background: vars.color.hoverBg },
})

export const menuHint = style({
    fontSize: 11,
    color: vars.color.textMuted,
})

// ---- ページの中身 ----

export const frame = style({
    position: "relative",
    width: "100%",
    height: "100%",
    overflow: "hidden",
    userSelect: "none",
    touchAction: "none",
    cursor: "default",
})

/** プロトタイプらしく、スクロールバーは表示しない */
export const scroller = style({
    position: "absolute",
    inset: 0,
    scrollbarWidth: "none",
})
globalStyle(`${scroller}::-webkit-scrollbar`, { display: "none" })

export const content = style({ position: "relative" })

export const pageImage = style({
    display: "block",
    pointerEvents: "none",
    userSelect: "none",
})

/** スクロールしても動かないレイヤー（ページ画像の該当部分を切り抜いて重ねる） */
export const fixedLayer = style({
    position: "absolute",
    overflow: "hidden",
})

/** それだけでスクロールするコンポーネントの見える枠（スクロールバーは出さない。実機の見た目に寄せる） */
export const scrollLayer = style({
    position: "absolute",
    scrollbarWidth: "none",
    selectors: { "&::-webkit-scrollbar": { display: "none" } },
})

export const scrollLayerContent = style({
    position: "relative",
})

export const hotspot = style({
    position: "absolute",
    cursor: "pointer",
    borderRadius: 2,
    transition: "background 150ms, box-shadow 150ms",
})

export const hotspotVisible = style({
    background: "rgba(24, 160, 251, 0.22)",
    boxShadow: `inset 0 0 0 2px ${vars.color.accent}`,
})
