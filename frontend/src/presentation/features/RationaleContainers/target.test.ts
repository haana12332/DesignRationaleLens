import { describe, expect, it } from "vitest"

import type { LayerNode } from "@/domain/layerTree"
import type { Overlay } from "@/domain/overlay"
import type { ScreenTransition } from "@/domain/prototype"

import { resolveRationaleTarget } from "./target"

const node: LayerNode = { id: "n1", figmaId: "A_Button", layer: "atom", parentId: "p", order: 0, absorbedIds: [], svgId: "s1" }
const link: ScreenTransition = {
    sourceLayerNodeId: "n1", trigger: "click", action: "navigate",
    destinationArtifactId: "s2", destinationLayerNodeId: null, animation: "instant",
}

const overlay: Overlay = {
    id: "o1", name: "O_Toast", screenArtifactId: "s1", overlayArtifactId: "s3", sourceLayerNodeId: "n1",
    trigger: { type: "user_action", detail: "" }, appearance: "popup", contextPreserved: true,
    dismiss: [{ type: "outside_click" }], closeLayerNodeId: null,
}

describe("resolveRationaleTarget", () => {
    it("未選択なら何も出さない", () => {
        expect(resolveRationaleTarget("design", null, null)).toBeNull()
        expect(resolveRationaleTarget("prototype", null, null)).toBeNull()
    })
    it("デザインモードは選択ノードが対象", () => {
        expect(resolveRationaleTarget("design", node, link)).toEqual({ kind: "node", node })
    })
    it("プロトタイプモードはリンクがあるときだけ、リンクが対象", () => {
        expect(resolveRationaleTarget("prototype", node, link)).toEqual({ kind: "link", node, transition: link })
        expect(resolveRationaleTarget("prototype", node, null)).toBeNull()
    })
    it("オーバレイの設計根拠はプロトタイプモードだけ。デザインモードではノードが対象", () => {
        expect(resolveRationaleTarget("prototype", node, null, overlay)).toEqual({ kind: "overlay", node, overlay })
        expect(resolveRationaleTarget("design", node, null, overlay)).toEqual({ kind: "node", node })
    })
})
