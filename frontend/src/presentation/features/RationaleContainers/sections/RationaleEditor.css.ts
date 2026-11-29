import { globalStyle, style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

// ---- 一覧 ----

export const list = style({ display: "flex", flexDirection: "column", gap: 22, marginTop: 32 })

export const listHeader = style({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 })

export const listTitle = style({ margin: 0, fontSize: 12, fontWeight: 600, letterSpacing: "0.04em", color: vars.color.textMuted })

export const addButton = style({
    width: 28,
    height: 28,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    border: `1px solid ${vars.color.border}`,
    borderRadius: 6,
    background: vars.color.panelBg,
    color: vars.color.text,
    fontSize: 18,
    lineHeight: 1,
    cursor: "pointer",
    ":hover": { borderColor: vars.color.accent, color: vars.color.accent },
    ":disabled": { opacity: 0.4, cursor: "default" },
})

/** ＋ を押したときの判断型の一覧。見出しのすぐ下に差し込み、コンテナの高さもその分伸びる */
export const menu = style({
    padding: 4,
    borderRadius: 8,
    border: `1px solid ${vars.color.border}`,
    background: vars.color.panelBg,
})

export const menuItem = style({
    display: "block",
    width: "100%",
    padding: "7px 10px",
    border: "none",
    borderRadius: 5,
    background: "transparent",
    color: vars.color.text,
    fontSize: 13,
    textAlign: "left",
    cursor: "pointer",
    ":hover": { background: vars.color.hoverBg },
})

export const menuHint = style({ display: "block", fontSize: 11, color: vars.color.textMuted, marginTop: 2 })

export const emptyText = style({ margin: 0, fontSize: 12, color: vars.color.textMuted })

export const errorText = style({ margin: "6px 0 0", fontSize: 12, color: "#ff8a80" })

// ---- 1 件 ----

/** 1 件。枠は付けず、余白と文字の大きさ・太さで区切る */
export const item = style({ paddingTop: 4 })

export const itemEditing = style({})

export const itemHeader = style({ display: "flex", alignItems: "center", gap: 4, marginBottom: 8 })

/** 判断型の名前（いちばん目立つ見出し） */
export const itemTitle = style({
    flex: 1,
    fontSize: 17,
    fontWeight: 700,
    lineHeight: 1.3,
    cursor: "text",
})

/** 判断型の名前（自分でタイトルを付けたとき、タイトルの上に小さく出す） */
export const itemType = style({ margin: "0 0 2px", fontSize: 11, fontWeight: 600, color: vars.color.textMuted, cursor: "help" })

/** タイトルの入力欄。見出しと同じ大きさ */
export const titleInput = style({
    width: "100%",
    boxSizing: "border-box",
    height: 34,
    padding: "0 8px",
    marginBottom: 10,
    border: `1px solid ${vars.color.border}`,
    borderRadius: 6,
    background: vars.color.canvasBg,
    color: vars.color.text,
    fontFamily: "inherit",
    fontSize: 17,
    fontWeight: 700,
    ":focus": { outline: "none", borderColor: vars.color.accent },
})

export const itemSubtitle = style({ margin: "0 0 6px", fontSize: 11, color: vars.color.textMuted })

export const iconButton = style({
    width: 24,
    height: 24,
    padding: 0,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    border: "none",
    borderRadius: 5,
    background: "transparent",
    color: vars.color.textMuted,
    cursor: "pointer",
    ":hover": { background: vars.color.hoverBg, color: vars.color.text },
})

globalStyle(`${iconButton} > svg`, { width: 13, height: 13, display: "block" })

/** 項目（ラベル + 中身） */
export const field = style({ marginTop: 12, selectors: { "&:first-of-type": { marginTop: 0 } } })

/** 項目名（コメント・プロパティなど）。小さく薄く */
export const fieldLabel = style({ margin: "0 0 4px", fontSize: 11, fontWeight: 600, color: vars.color.textMuted })

/** 読むときの文章。選択してコピーできる（編集は鉛筆アイコンから） */
export const fieldText = style({
    margin: 0,
    fontSize: 13,
    lineHeight: 1.6,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
    cursor: "text",
})

export const fieldEmpty = style({ color: vars.color.textMuted })

/** リストだけの判断型（やること・やらないこと）は 2 列に並べる */
export const twoColumns = style({ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 })

export const bulletList = style({ margin: 0, paddingLeft: 0, listStyle: "none", fontSize: 13, lineHeight: 1.6, cursor: "text" })

export const bullet = style({ display: "flex", gap: 6, overflowWrap: "anywhere" })

/** 設計根拠の画像の表示幅（キャンバス座標の px）。高さは画像の縦横比に合わせ、切り取らない */
export const RATIONALE_IMAGE_WIDTH = 300

export const thumb = style({
    display: "block",
    width: RATIONALE_IMAGE_WIDTH,
    height: "auto",
    boxSizing: "border-box",
    borderRadius: 6,
    border: `1px solid ${vars.color.border}`,
    cursor: "zoom-in",
})

/** 画像（複数枚）を並べる。幅は固定、高さは画像ごとに違うので、入るだけ横に並べて折り返す */
export const thumbGrid = style({
    display: "flex",
    flexWrap: "wrap",
    alignItems: "flex-start",
    gap: 8,
})

export const thumbItem = style({
    position: "relative",
    width: RATIONALE_IMAGE_WIDTH,
})

export const thumbSmall = style({
    display: "block",
    width: RATIONALE_IMAGE_WIDTH,
    height: "auto",
    boxSizing: "border-box",
    borderRadius: 6,
    border: `1px solid ${vars.color.border}`,
    cursor: "zoom-in",
})

/** 編集中、画像の右上に出す「外す」ボタン */
export const thumbRemove = style({
    position: "absolute",
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    border: "none",
    background: "rgba(0, 0, 0, 0.65)",
    color: "#fff",
    fontSize: 13,
    lineHeight: "22px",
    cursor: "pointer",
    padding: 0,
})

// ---- 編集 ----

const inputBase = {
    width: "100%",
    boxSizing: "border-box",
    border: `1px solid ${vars.color.border}`,
    borderRadius: 6,
    background: vars.color.canvasBg,
    color: vars.color.text,
    fontFamily: "inherit",
    fontSize: 13,
    ":focus": { outline: "none", borderColor: vars.color.accent },
} as const

export const textarea = style({ ...inputBase, minHeight: 64, padding: "6px 8px", lineHeight: 1.6, resize: "vertical" })

export const input = style({ ...inputBase, height: 28, padding: "0 8px" })

export const select = style({ ...inputBase, height: 28, padding: "0 6px" })

export const listRow = style({ display: "flex", gap: 4, marginBottom: 4 })

export const smallButton = style({
    height: 26,
    padding: "0 10px",
    border: `1px solid ${vars.color.border}`,
    borderRadius: 5,
    background: "transparent",
    color: vars.color.text,
    fontSize: 12,
    cursor: "pointer",
    whiteSpace: "nowrap",
    ":hover": { background: vars.color.hoverBg },
    ":disabled": { opacity: 0.4, cursor: "default" },
})

export const primaryButton = style([
    smallButton,
    { borderColor: vars.color.accent, background: vars.color.accent, color: "#fff", ":hover": { opacity: 0.85, background: vars.color.accent } },
])

export const actions = style({ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 6, marginTop: 10 })

export const actionsHint = style({ flex: 1, fontSize: 11, color: vars.color.textMuted })

export const imageEditor = style({ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 6 })

/** 長い文章は 3 行で畳む（「続きを読む」で開く） */
export const clamped = style({
    display: "-webkit-box",
    WebkitLineClamp: 3,
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
})

export const readMore = style({
    marginTop: 2,
    padding: 0,
    border: "none",
    background: "none",
    color: vars.color.accent,
    fontSize: 12,
    cursor: "pointer",
})

// ---- プロパティ（Figma のデザインパネル風） ----

export const propStack = style({ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 })

export const propGrid = style({ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 8, rowGap: 4, fontSize: 13 })

export const propPair = style({ display: "inline-flex", alignItems: "center", gap: 8 })

export const propLabel = style({ fontSize: 11, color: vars.color.textMuted })

export const swatch = style({
    width: 14,
    height: 14,
    flexShrink: 0,
    borderRadius: 3,
    boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.25)",
})

/** プロパティの値 1 つ分の枠（Figma のデザインパネルの入力欄のように） */
export const propBox = style({
    display: "flex",
    alignItems: "center",
    gap: 8,
    minHeight: 30,
    padding: "4px 10px",
    boxSizing: "border-box",
    border: `1px solid ${vars.color.border}`,
    borderRadius: 6,
    fontSize: 13,
    overflowWrap: "anywhere",
})

/** 画像を付ける枠（ドロップ・ファイル選択。貼り付けは編集中の枠全体で受ける） */
export const imageDrop = style({
    alignSelf: "stretch",
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 8,
    padding: "10px 12px",
    borderRadius: 6,
    border: `1px dashed ${vars.color.border}`,
    transition: "border-color 0.12s, background 0.12s",
})

/** 画像をドラッグして重ねているとき */
export const imageDropActive = style({ borderColor: vars.color.accent, background: "rgba(24,160,251,0.08)" })

export const imageDropHint = style({ fontSize: 11, color: vars.color.textMuted, lineHeight: 1.8 })
