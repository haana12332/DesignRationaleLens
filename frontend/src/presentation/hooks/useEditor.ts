import { useEffect, useState } from "react"

import type { CanvasUseCases } from "@/application/canvas"
import type { GuiElementUseCases } from "@/application/guiElement"
import type { LayerTreeUseCases } from "@/application/layerTree"
import type { Offset, Point, Viewport } from "@/domain/canvas"
import type { GuiElement } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"

const INITIAL_VIEWPORT: Viewport = { x: 80, y: 80, zoom: 1 }
const ERROR_DISMISS_MS = 8000

/**
 * 設計キャンバスの状態（表示範囲・要素・レイヤーツリー・選択）と操作をまとめたフック。
 * 計算はユースケースに任せ、ここでは状態の持ち方だけを担当する。
 */
function useEditor(
    canvasUseCases: CanvasUseCases,
    guiElementUseCases: GuiElementUseCases,
    layerTreeUseCases: LayerTreeUseCases,
) {
    const [viewport, setViewport] = useState<Viewport>(INITIAL_VIEWPORT)
    const [elements, setElements] = useState<GuiElement[]>([])
    const [layerNodes, setLayerNodes] = useState<LayerNode[]>([])
    const [selectedLayerNodeId, setSelectedLayerNodeId] = useState<string | null>(null)
    const [importError, setImportError] = useState<string | null>(null)

    function pan(offset: Offset) {
        setViewport((v) => canvasUseCases.panViewport(v, offset))
    }

    function zoomAt(screenPoint: Point, factor: number) {
        setViewport((v) => canvasUseCases.zoomViewportAtPoint(screenPoint, v, factor))
    }

    /**
     * SVG ファイルを読み込んでキャンバスに追加する。
     * - GuiElement.id を layerNode.svgId として使うことで両者を紐付ける
     * - 作成した GuiElement と nodes を返す（DB 保存のために呼び出し元が使う）
     */
    function importSvg(rawSvg: string): { element: GuiElement; nodes: LayerNode[] } | null {
        const elementResult = guiElementUseCases.pasteGuiArtifact(rawSvg, elements.length)
        if (!elementResult.ok) {
            setImportError(elementResult.error)
            return null
        }

        // GuiElement.id を svgId として渡すことで LayerNode と GuiElement を接続する
        const treeResult = layerTreeUseCases.importLayerTree(rawSvg, elementResult.element.id)
        // 層の名前に違反があれば取り込まない（層のない成果物が残ると、選択も削除もできなくなるため）
        if (!treeResult.ok) {
            const [first, ...rest] = treeResult.errors
            setImportError(
                `取り込めませんでした: ${first.message}
${first.fix}` + (rest.length > 0 ? `
ほかに ${rest.length} 件の問題があります` : ""),
            )
            return null
        }
        const nodes = treeResult.nodes

        setElements((prev) => [...prev, elementResult.element])
        setLayerNodes((prev) => [...prev, ...nodes])
        setImportError(null)

        return { element: elementResult.element, nodes }
    }

    /**
     * 指定した GUI 成果物をワールド座標で (dx, dy) だけ移動する。
     * P_ 要素全体（SVG ひとまとまり）が動く。
     */
    function moveElement(id: string, dx: number, dy: number) {
        setElements((prev) =>
            prev.map((el) => (el.id === id ? { ...el, x: el.x + dx, y: el.y + dy } : el)),
        )
    }

    /**
     * レイヤーノードを選択する。
     * - 異なる id → 選択切り替え
     * - 同じ id / null → 選択解除
     */
    function selectLayerNode(id: string | null) {
        setSelectedLayerNodeId((prev) => (prev === id ? null : id))
    }

    /**
     * DB から取得した GuiElement と LayerNode でキャンバスの状態を上書きする。
     * ページロード時の復元に使う。
     */
    function restoreArtifacts(restoredElements: GuiElement[], restoredNodes: LayerNode[]) {
        setElements(restoredElements)
        setLayerNodes(restoredNodes)
    }

    /**
     * undo 用: 移動前のワールド座標に戻す。DB への反映は呼び出し元が行う。
     */
    function restoreElementPosition(id: string, x: number, y: number) {
        setElements((prev) => prev.map((el) => (el.id === id ? { ...el, x, y } : el)))
    }

    /**
     * undo 用: 削除した GuiElement と LayerNode を先頭に戻す。
     * 既に同 id が残っていれば何もしない。
     */
    function restoreElement(element: GuiElement, nodes: LayerNode[]) {
        setElements((prev) => {
            if (prev.some((el) => el.id === element.id)) return prev
            return [element, ...prev]
        })
        setLayerNodes((prev) => {
            const existing = new Set(prev.filter((n) => n.svgId === element.id).map((n) => n.id))
            const fresh = nodes.filter((n) => !existing.has(n.id))
            return fresh.length > 0 ? [...prev, ...fresh] : prev
        })
    }

    /**
     * 指定した GuiElement とそれに属する LayerNode を全て削除する。
     * DB への削除は呼び出し元が行う（非同期・ノンブロッキング）。
     */
    function deleteElement(elementId: string) {
        setSelectedLayerNodeId((prev) => {
            if (!prev) return null
            const node = layerNodes.find((n) => n.id === prev)
            return node?.svgId === elementId ? null : prev
        })
        setElements((prev) => prev.filter((el) => el.id !== elementId))
        setLayerNodes((prev) => prev.filter((n) => n.svgId !== elementId))
    }

    useEffect(() => {
        if (!importError) return
        const timerId = setTimeout(() => setImportError(null), ERROR_DISMISS_MS)
        return () => clearTimeout(timerId)
    }, [importError])

    return {
        viewport, elements, layerNodes, selectedLayerNodeId, importError,
        // 取り込み後の保存の失敗など、画面に知らせたいエラー
        showImportError: setImportError,
        pan, zoomAt, importSvg, moveElement, selectLayerNode, restoreArtifacts, deleteElement,
        restoreElementPosition, restoreElement,
    }
}
export default useEditor
