import { describe, expect, it } from "vitest"

import type { LayerNode } from "@/domain/layerTree"
import type { Overlay } from "@/domain/overlay"
import type { ScreenTransition } from "@/domain/prototype"

import { rationaleTargetKey, resolveRationaleTargets } from "./target"

const node: LayerNode = { id: "n1", figmaId: "A_Button", layer: "atom", parentId: "p", order: 0, absorbedIds: [], svgId: "s1" }
const link: ScreenTransition = {
    sourceLayerNodeId: "n1", trigger: "click", action: "navigate",
    destinationArtifactId: "s2", destinationLayerNodeId: null, animation: "instant",
}

const overlay: Overlay = {
    id: "o1", name: "O_Toast", screenArtifactId: "s1", overlayArtifactId: "s3", sourceLayerNodeId: "n1",
    trigger: { type: "user_action", detail: "" }, appearance: "popup", contextPreserved: true,
    dismiss: [{ type: "outside_click" }], position: { type: "center" }, closeLayerNodeId: null,
}

describe("resolveRationaleTargets（モードによらない）", () => {
    it("未選択なら何も出さない", () => {
        expect(resolveRationaleTargets(null, link, overlay)).toEqual([])
    })

    it("リンクのないノードは、そのノード（左右のコンテナ）だけ", () => {
        expect(resolveRationaleTargets(node, null, null)).toEqual([{ kind: "node", node }])
    })

    it("画面遷移の起点を選んだら、ノードとリンクの両方を出す", () => {
        expect(resolveRationaleTargets(node, link)).toEqual([
            { kind: "node", node },
            { kind: "link", node, transition: link },
        ])
    })

    it("オーバレイの起点を選んだら、ノードとオーバレイの両方を出す", () => {
        expect(resolveRationaleTargets(node, null, overlay)).toEqual([
            { kind: "node", node },
            { kind: "overlay", node, overlay },
        ])
    })

    it("描き分けの key は種類ごとに違う", () => {
        const keys = resolveRationaleTargets(node, link, overlay).map(rationaleTargetKey)
        expect(new Set(keys).size).toBe(3)
    })
})
