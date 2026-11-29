import { describe, expect, it } from "vitest"

import type { LayerNode } from "@/domain/layerTree"

import { parseRationaleHtml } from "./rationaleApi"

// edit recod の書き出し（列: # / 時刻 / 操作 / 種類 / 要素名 / 変更内容 / 画像 / 判断の種類 / 対象の階層 / コメント）と同じ形
const row = (cells: { element: string; changes: string; code?: string; layer?: string; comment: string; img?: boolean }) => `
<tr>
  <td>1</td><td>15:12:02</td><td>プロパティ変更</td><td>VECTOR</td>
  <td>${cells.element}</td>
  <td>${cells.changes}</td>
  <td>${cells.img ? '<img src="data:image/png;base64,AAAA">' : ""}</td>
  <td>${cells.code ? `判断<small>${cells.code}</small>` : ""}</td>
  <td>${cells.layer ? `層<small>${cells.layer}</small>` : ""}</td>
  <td>${cells.comment}</td>
</tr>`

const html = (rows: string[]) => `<table><thead><tr><th>#</th></tr></thead><tbody>${rows.join("")}</tbody></table>`

const node = (id: string, figmaId: string, layer: LayerNode["layer"], svgId = "cart"): LayerNode => ({
    id, figmaId, layer, parentId: null, order: 0, absorbedIds: [], svgId,
})
const nodes = [
    node("n-checkbox", "A_checkbox", "atom"),
    node("n-name-home", "A_product_name", "atom", "home"),
    node("n-name-cart", "A_product_name", "atom", "cart"),
]

describe("HTML ログの取り込み", () => {
    it("変更内容はタイトル（全文）、コメントはコメント欄に入り、要素名が 1 つだけ一致すれば自動で紐づく", () => {
        const { rows, stats } = parseRationaleHtml(
            html([
                row({
                    element: "A_checkbox",
                    changes: "格納先: EC → O_cart_item",
                    code: "classOrTokenReuseDetermineType",
                    layer: "Atom",
                    comment: "同じ画面のギフトラッピング欄でもすでに使っているチェックボックスを選んだ。",
                    img: true,
                }),
            ]),
            nodes,
        )
        expect(rows).toHaveLength(1)
        expect(rows[0]).toMatchObject({
            // 以前の「流用」の名前も、トークン・クラスの設計判断として取り込む
            determineType: "token_class_design",
            content: "同じ画面のギフトラッピング欄でもすでに使っているチェックボックスを選んだ。",
            // 操作の種類（プロパティ変更）は付けない
            operationContent: "格納先: EC → O_cart_item",
            target: { kind: "component", layerNodeId: "n-checkbox" },
            payload: {
                title: "格納先: EC → O_cart_item",
                // 以前の「流用」のコメントも、採用理由（comment）に入る
                comment: "同じ画面のギフトラッピング欄でもすでに使っているチェックボックスを選んだ。",
                targetLayer: "atom",
                snapshots: [{ dataUrl: "data:image/png;base64,AAAA" }],
            },
        })
        expect(stats).toMatchObject({ total: 1, linked: 1, unlinked: 0 })
    })

    it("同じ名前の要素が複数・見つからない・属性だけの判断型は未紐づけで取り込み、内訳を数える", () => {
        const { rows, stats } = parseRationaleHtml(
            html([
                row({ element: "A_product_name", changes: "", code: "objectPurposeDetermineType", comment: "商品名" }),
                row({ element: "(unknown)", changes: "", code: "objectPurposeDetermineType", comment: "消えた要素" }),
                row({ element: "A_checkbox", changes: "塗り: #000", code: "staticPropertyDetermineType", comment: "黒" }),
            ]),
            nodes,
        )
        expect(rows.map((r) => r.target)).toEqual([null, null, null])
        expect(stats).toMatchObject({ linked: 0, unlinked: 3, unlinkedAmbiguous: 1, unlinkedNotFound: 1, unlinkedUnsupported: 1 })
        // 変更内容がなければタイトルなし（判断型の名前で表示）
        expect("title" in rows[0].payload).toBe(false)
    })

    it("以前の stateDetermineType も状態設計として取り込む。判断型・コメントがない行は数えて飛ばす", () => {
        const { rows, stats } = parseRationaleHtml(
            html([
                row({ element: "A_checkbox", changes: "", code: "stateDetermineType", comment: "最初は全部チェック" }),
                row({ element: "A_checkbox", changes: "", comment: "判断型なし" }),
                row({ element: "A_checkbox", changes: "", code: "stateDetermineType", comment: "" }),
            ]),
            nodes,
        )
        expect(rows.map((r) => r.determineType)).toEqual(["state_design"])
        expect(rows[0].target).toEqual({ kind: "component", layerNodeId: "n-checkbox" })
        expect(stats).toMatchObject({ rawTotal: 3, skippedNoDetermineType: 1, skippedNoContent: 1 })
    })

    it("以前の「目的」の名前も、トークン・クラスの設計判断の採用理由の欄に取り込む", () => {
        const { rows } = parseRationaleHtml(
            html([row({ element: "A_checkbox", changes: "", code: "classOrTokenPurposeDetermineType", layer: "Attribute", comment: "ブランド色" })]),
            nodes,
        )
        expect(rows[0]).toMatchObject({ determineType: "token_class_design", payload: { comment: "ブランド色" } })
    })
})
