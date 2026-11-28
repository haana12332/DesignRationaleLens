import { globalStyle, style } from "@vanilla-extract/css"

import { vars } from "@/style/theme.css"

/** Markdown を表示する領域。中の要素は globalStyle で見た目を付ける */
export const markdown = style({
    color: vars.color.text,
    fontSize: 14,
    lineHeight: 1.75,
    wordBreak: "break-word",
})

const m = (selector: string) => `${markdown} ${selector}`

globalStyle(m("> :first-child"), { marginTop: 0 })
globalStyle(m("> :last-child"), { marginBottom: 0 })

globalStyle(m("h1, h2, h3, h4, h5, h6"), {
    margin: "1.6em 0 0.6em",
    fontWeight: 700,
    lineHeight: 1.35,
})
globalStyle(m("h1"), { fontSize: 24, paddingBottom: 8, borderBottom: `1px solid ${vars.color.border}` })
globalStyle(m("h2"), { fontSize: 19, paddingBottom: 6, borderBottom: `1px solid ${vars.color.border}` })
globalStyle(m("h3"), { fontSize: 16 })
globalStyle(m("h4, h5, h6"), { fontSize: 14 })

globalStyle(m("p, ul, ol, table, pre, blockquote"), { margin: "0 0 1em" })
globalStyle(m("ul, ol"), { paddingLeft: "1.6em" })
globalStyle(m("li + li"), { marginTop: 4 })
globalStyle(m("li > ul, li > ol"), { margin: "4px 0 0" })
// チェックリスト（- [ ] / - [x]）
globalStyle(m("li.task-list-item"), { listStyle: "none", marginLeft: "-1.4em" })
globalStyle(m("li.task-list-item input"), { marginRight: 6, verticalAlign: "middle" })

globalStyle(m("a"), { color: vars.color.accent, textDecoration: "none" })
globalStyle(m("a:hover"), { textDecoration: "underline" })
globalStyle(m("strong"), { color: "#ffffff" })
globalStyle(m("hr"), { border: "none", borderTop: `1px solid ${vars.color.border}`, margin: "1.5em 0" })

globalStyle(m("blockquote"), {
    padding: "2px 14px",
    borderLeft: `3px solid ${vars.color.accent}`,
    color: vars.color.textMuted,
    background: "rgba(255,255,255,0.03)",
})

globalStyle(m("code"), {
    padding: "1px 5px",
    borderRadius: 4,
    background: "rgba(255,255,255,0.08)",
    fontFamily: "ui-monospace, SFMono-Regular, Consolas, monospace",
    fontSize: "0.9em",
})
globalStyle(m("pre"), {
    padding: "12px 14px",
    borderRadius: 6,
    background: vars.color.canvasBg,
    border: `1px solid ${vars.color.border}`,
    overflowX: "auto",
})
globalStyle(m("pre code"), { padding: 0, background: "none" })

// 表は横にはみ出したらその場でスクロールさせる
globalStyle(m("table"), {
    display: "block",
    maxWidth: "100%",
    overflowX: "auto",
    borderCollapse: "collapse",
})
globalStyle(m("th, td"), {
    padding: "6px 12px",
    border: `1px solid ${vars.color.border}`,
    textAlign: "left",
    verticalAlign: "top",
})
globalStyle(m("th"), { background: "rgba(255,255,255,0.05)", fontWeight: 600, whiteSpace: "nowrap" })
globalStyle(m("tr:nth-child(even) td"), { background: "rgba(255,255,255,0.02)" })

export const empty = style({
    color: vars.color.textMuted,
    fontStyle: "italic",
})

// ---- 画像 ----
export const imageLink = style({ display: "inline-block", maxWidth: "100%", cursor: "zoom-in" })
globalStyle(m("img"), {
    display: "block",
    maxWidth: "100%",
    height: "auto",
    borderRadius: 4,
    border: `1px solid ${vars.color.border}`,
    background: "#fff",
})
/** アップロード中（URL がまだない）画像 */
export const imagePending = style({
    display: "inline-block",
    padding: "8px 12px",
    borderRadius: 4,
    border: `1px dashed ${vars.color.border}`,
    color: vars.color.textMuted,
    fontSize: 12,
})
