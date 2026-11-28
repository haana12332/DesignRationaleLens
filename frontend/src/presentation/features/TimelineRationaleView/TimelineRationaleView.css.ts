import { style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

/** パネル全体: キャンバス下部に固定。高さは state で管理（初期 50vh） */
export const panel = style({
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    display: "flex",
    flexDirection: "column",
    background: vars.color.panelBg,
    borderTop: `1px solid ${vars.color.border}`,
    overflowX: "hidden",
    overflowY: "hidden",
    zIndex: 10,
})

/** ドラッグハンドル: パネル上端に配置、上下ドラッグでリサイズ */
export const dragHandle = style({
    flexShrink: 0,
    height: 12,
    cursor: "ns-resize",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    userSelect: "none",
    borderBottom: `1px solid ${vars.color.border}`,
    "::after": {
        content: '""',
        display: "block",
        width: 36,
        height: 3,
        borderRadius: 2,
        background: vars.color.border,
    },
})

/** ステップを横並びに配置するトラック（ドラッグハンドル下の残り高さを占有） */
export const track = style({
    flex: 1,
    minHeight: 0,
    display: "flex",
    flexDirection: "row",
    alignItems: "stretch",
    overflowX: "auto",
    overflowY: "hidden",
    padding: "12px 16px",
    gap: 12,
    boxSizing: "border-box",
})

/** 1 ステップのカード（幅 400px 固定、高さ = パネル高さ） */
export const card = style({
    width: 400,
    flexShrink: 0,
    display: "flex",
    flexDirection: "column",
    border: `1px solid ${vars.color.border}`,
    borderRadius: 8,
    background: vars.color.canvasBg,
    overflow: "hidden",
    height: "100%",
    boxSizing: "border-box",
})

/** ステップ番号バッジ */
export const stepIndex = style({
    fontSize: 10,
    color: vars.color.textMuted,
    padding: "4px 15px 0",
    flexShrink: 0,
})

/**
 * ① 画像ラッパー: 残り高さをすべて吸収（flexGrow）。
 *   画像が wrapper より高ければ縦スクロールで全体を確認可能。
 *   左右 15px padding → 画像幅 370px。
 */
export const cardImageWrapper = style({
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minHeight: 0,
    padding: "8px 15px",
    borderBottom: `1px solid ${vars.color.border}`,
    overflowY: "auto",
    overflowX: "hidden",
})

/** 画像本体: ラッパー幅（370px）に追従、高さは自然比率 */
export const cardImage = style({
    width: "100%",
    height: "auto",
    display: "block",
    borderRadius: 4,
})

/** ② 操作内容エリア（下部に固定、縮まない） */
export const cardAction = style({
    padding: "8px 15px",
    fontSize: 12,
    color: vars.color.text,
    borderBottom: `1px solid ${vars.color.border}`,
    flexShrink: 0,
})

export const cardSectionLabel = style({
    fontSize: 10,
    color: vars.color.textMuted,
    letterSpacing: "0.04em",
    marginBottom: 4,
})

export const cardActionEmpty = style({
    color: vars.color.textMuted,
    fontStyle: "italic",
})

/**
 * ③ コメントエリア（下部）。コメントは省略せずに全文を出す。
 * 長いときはカードの高さの半分までにして、その中で縦にスクロールする（画像が見えなくならないように）
 */
export const cardRationale = style({
    padding: "8px 15px",
    fontSize: 12,
    color: vars.color.text,
    flexShrink: 0,
    maxHeight: "50%",
    overflowY: "auto",
    boxSizing: "border-box",
})

/** 画像がないカードでは、コメントが残りの高さをすべて使う */
export const cardRationaleFill = style({
    flexGrow: 1,
    flexBasis: 0,
    minHeight: 0,
    maxHeight: "none",
})

/** コメントのテキスト（全文。改行もそのまま表示する） */
export const rationaleContent = style({
    margin: 0,
    lineHeight: 1.6,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
})

/** カード上端: ステップ番号と編集・削除ボタン */
export const cardHeader = style({
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexShrink: 0,
    paddingRight: 8,
})

export const cardTools = style({
    display: "flex",
    gap: 4,
    paddingTop: 4,
})

export const cardToolButton = style({
    padding: "2px 8px",
    fontSize: 10,
    borderRadius: 3,
    border: `1px solid ${vars.color.border}`,
    background: "transparent",
    color: vars.color.textMuted,
    cursor: "pointer",
    ":hover": { background: vars.color.hoverBg, color: vars.color.text },
})

/** 末尾の「ステップを追加」カード */
export const addCard = style({
    width: 200,
    flexShrink: 0,
    height: "100%",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    border: `1px dashed ${vars.color.border}`,
    borderRadius: 8,
    background: "transparent",
    color: vars.color.textMuted,
    fontSize: 12,
    cursor: "pointer",
    ":hover": { background: vars.color.hoverBg, color: vars.color.text },
})

export const addCardPlus = style({
    fontSize: 24,
    lineHeight: 1,
})

/** ローディング・空状態のメッセージ */
export const notice = style({
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 48,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: vars.color.panelBg,
    borderTop: `1px solid ${vars.color.border}`,
    fontSize: 12,
    color: vars.color.textMuted,
    zIndex: 10,
})

/** トラック末尾の余白（幅は TimelineRationaleView が表示に合わせて決める） */
export const trackSpacer = style({
    flexShrink: 0,
    alignSelf: "stretch",
    width: 0,
    pointerEvents: "none",
})
