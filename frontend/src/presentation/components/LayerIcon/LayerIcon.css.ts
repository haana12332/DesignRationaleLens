import { globalStyle, style, styleVariants } from "@vanilla-extract/css"

/**
 * アイコンの枠。中の SVG は枠に対する割合で大きさを決める（元のファイルの大きさの比を保つ）。
 * 元のファイルは 16px の枠を想定した大きさ: フレーム 16 / 画像 12 / テキスト・ベクター 10。
 */
export const icon = style({
    flexShrink: 0,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    color: "currentColor",
    opacity: 0.8,
})

export const iconSize = styleVariants({
    /** レイヤーツリーなど（12〜13px の文字）。元のファイルと同じ大きさ */
    panel: { width: 16, height: 16 },
    /** 周りの文字の大きさに合わせる。枠を文字の高さ（1em）にそろえる */
    text: { width: "1em", height: "1em" },
})

globalStyle(`${icon} svg`, { display: "block", width: "100%", height: "100%" })
globalStyle(`${icon}[data-icon="image"] svg`, { width: "75%", height: "75%" })
globalStyle(`${icon}[data-icon="text"] svg, ${icon}[data-icon="vector"] svg`, { width: "62.5%", height: "62.5%" })

export const label = style({
    display: "inline-flex",
    alignItems: "center",
    minWidth: 0,
    maxWidth: "100%",
})

export const labelSize = styleVariants({
    panel: { gap: 6 },
    // 見出しは長い名前が折り返すので、アイコンを 1 行目の高さにそろえる
    text: { gap: "0.3em", alignItems: "flex-start" },
})

const nameBase = style({ minWidth: 0 })

export const nameSize = styleVariants({
    // 一覧では 1 行に収めて「…」で省略する
    panel: [nameBase, { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }],
    // 見出しは折り返して全部見せる
    text: [nameBase, { overflowWrap: "anywhere" }],
})

/** 見出し（size="text"）のアイコンを 1 行目の文字の中央に置く */
globalStyle(`${labelSize.text} > ${icon}`, { marginTop: "calc((1lh - 1em) / 2)" })
