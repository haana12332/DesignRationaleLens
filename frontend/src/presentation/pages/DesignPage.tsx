import { useRef, useEffect, useMemo, useState, useCallback } from "react"
import type { ChangeEvent } from "react"
import { useQuery } from "@tanstack/react-query"
import { useParams, useLocation } from "react-router"

import type { CanvasUseCases } from "@/application/canvas"
import type { GuiElementUseCases } from "@/application/guiElement"
import type { LayerTreeUseCases } from "@/application/layerTree"
import type { PrototypeUseCases } from "@/application/prototype"
import type { RationaleView } from "@/domain/project"
import { DEFAULT_RATIONALE_VIEW } from "@/domain/project"
import { actionSourceIds } from "@/domain/prototype"
import { stateNodeIds as collectStateNodeIds } from "@/domain/stateGroup"
import { ApiError } from "@/infra/apiClient"
import { fetchProjects } from "@/infra/projectApi"
import { saveGuiArtifact, fetchGuiArtifacts, deleteGuiArtifact, updateArtifactPosition, restoreLayerNodes } from "@/infra/guiArtifactApi"
import { AppHeader } from "@/presentation/components/AppHeader"
import { sidebarLayoutClass } from "@/presentation/components/Sidebar"
import { AttributePanel } from "@/presentation/features/AttributePanel"
import Canvas from "@/presentation/features/Canvas"
import { ExperimentDrawer } from "@/presentation/features/ExperimentDrawer"
import { LayerTreePanel } from "@/presentation/features/LayerTreePanel"
import { ModeToolbar } from "@/presentation/features/ModeToolbar"
import type { EditorMode } from "@/presentation/features/ModeToolbar"
import { PrototypeOverlay } from "@/presentation/features/PrototypeOverlay"
import { PrototypePanel } from "@/presentation/features/PrototypePanel"
import { RationaleContainers, rationaleTargetKey, resolveRationaleTargets } from "@/presentation/features/RationaleContainers"
import { buildPropertyOptions } from "@/presentation/features/RationaleContainers/sections/propertyOptions"
import { RationaleImportModal } from "@/presentation/features/RationaleImport/RationaleImportModal"
import { UnlinkedRationalePanel } from "@/presentation/features/UnlinkedRationalePanel/UnlinkedRationalePanel"
import { TimelineRationaleView } from "@/presentation/features/TimelineRationaleView/TimelineRationaleView"
import useEditor from "@/presentation/hooks/useEditor"
import { useExperimentSession } from "@/presentation/hooks/useExperimentSession"
import { useLayerBBoxes } from "@/presentation/hooks/useLayerBBoxes"
import { useNodeAttributes } from "@/presentation/hooks/useNodeAttributes"
import { useNodeKinds } from "@/presentation/hooks/useNodeKinds"
import { usePrototype } from "@/presentation/hooks/usePrototype"
import { useLayerNodeIdsWithRationales } from "@/presentation/hooks/useRationales"
import { useStateGroups } from "@/presentation/hooks/useStateGroups"
import { LayerPickContext } from "@/presentation/hooks/layerPick"
import type { LayerPickContextValue, LayerPickRequest } from "@/presentation/hooks/layerPick"
import { shrinkSvgImages } from "@/presentation/utils/shrinkSvgImages"
import { paths } from "@/routes"
import { vars } from "@/style/theme.css"

type Props = {
    canvasUseCases: CanvasUseCases
    guiElementUseCases: GuiElementUseCases
    layerTreeUseCases: LayerTreeUseCases
    prototypeUseCases: PrototypeUseCases
}

type HistoryEntry =
    | { kind: "move"; elementId: string; prevX: number; prevY: number }
    | { kind: "delete"; element: import("@/domain/guiElement").GuiElement; nodes: import("@/domain/layerTree").LayerNode[] }

/** 設計ページ（/design/:verification_id）。インポートした GUI 成果物を配置する無限キャンバス */
export function DesignPage({ canvasUseCases, guiElementUseCases, layerTreeUseCases, prototypeUseCases }: Props) {
    const { verification_id: projectId } = useParams<{ verification_id: string }>()
    const location = useLocation()
    const editor = useEditor(canvasUseCases, guiElementUseCases, layerTreeUseCases)
    const layerBBoxes = useLayerBBoxes(editor.elements, editor.layerNodes)
    const prototype = usePrototype(projectId, prototypeUseCases)
    const attributes = useNodeAttributes(projectId)
    const [mode, setMode] = useState<EditorMode>("design")
    const [showImportModal, setShowImportModal] = useState(false)
    // ツリー（とキャンバス）でレイヤーを指定してもらう依頼（メジャーの起点・終点）
    const [pickRequest, setPickRequest] = useState<LayerPickRequest | null>(null)
    const [pickError, setPickError] = useState<string | null>(null)
    const layerPick = useMemo<LayerPickContextValue>(
        () => ({
            request: pickRequest,
            start: (request) => {
                setPickRequest(request)
                setPickError(null)
            },
            cancel: () => {
                setPickRequest(null)
                setPickError(null)
            },
        }),
        [pickRequest],
    )
    // Esc で指定をやめる
    useEffect(() => {
        if (!pickRequest) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") layerPick.cancel()
        }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [pickRequest, layerPick])
    const fileInputRef = useRef<HTMLInputElement>(null)
    // undo 履歴（最大 50 ステップ）
    const historyRef = useRef<HistoryEntry[]>([])
    const [canUndo, setCanUndo] = useState(false)
    // ドラッグ開始時の位置（move の undo 用）
    const prevPositionRef = useRef<{ id: string; x: number; y: number } | null>(null)
    // 設計根拠コンテナの表示／非表示（どのノードの根拠を出すかは、ツリー／キャンバスでの選択で決まる）
    const [reviewMode, setReviewMode] = useState(false)
    // 設計根拠の表示方法。プロジェクトを開くときに選択し、設計ページ内では変更しない
    const pageView: RationaleView =
        (location.state as { rationaleView?: RationaleView } | null)?.rationaleView ?? DEFAULT_RATIONALE_VIEW
    // 被験者実験（課題ドロワーと操作ログ）
    // 課題は、プロジェクト名が課題セットの projectName と一致するプロジェクトでだけ出す（一覧は AppHeader と共有）
    const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: fetchProjects })
    const projectName = projects?.find((p) => p.id === projectId)?.name
    const experiment = useExperimentSession(projectId, projectName, pageView)
    const { logger } = experiment
    // 実験中は開始時の表示方法に固定する（リロードで location.state が消えても条件が変わらないように）
    const rationaleView: RationaleView = experiment.lockedView ?? pageView
    const structureView = rationaleView === "structure"
    // 画面遷移かオーバレイが付いているレイヤー（ツリーに印を付ける）
    const actionNodeIds = useMemo(() => actionSourceIds(prototype.state), [prototype.state])
    // 画面遷移が付いているレイヤー（時系列型の設計根拠を状態遷移リンクに紐づけるとき）
    const transitionSourceIds = useMemo(
        () => new Set(prototype.state.screenTransitions.map((t) => t.sourceLayerNodeId)),
        [prototype.state.screenTransitions],
    )


    // ページロード時に DB から gui_artifacts を復元する
    useEffect(() => {
        if (!projectId) return
        fetchGuiArtifacts(projectId)
            .then((artifacts) => {
                const restoredElements = artifacts
                    .map((a) => guiElementUseCases.restoreGuiArtifact(a))
                    .filter((el): el is NonNullable<typeof el> => el !== null)

                const restoredNodes = artifacts.flatMap(restoreLayerNodes)

                editor.restoreArtifacts(restoredElements, restoredNodes)

                // 属性ができる前に取り込んだ成果物は、ここで SVG を解析して属性を作る
                attributes.ensureMissing(restoredElements, restoredNodes).catch((err) =>
                    console.error("[DesignPage] 属性の作成に失敗:", err),
                )
            })
            .catch((err) => console.error("[DesignPage] DB 復元に失敗:", err))
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [projectId])

    // Delete / Backspace キーで選択中の GuiElement を削除
    useEffect(() => {
        function handleKeyDown(e: KeyboardEvent) {
            if (e.key !== "Delete" && e.key !== "Backspace") return
            // input 等にフォーカスがある場合は無視
            const tag = (e.target as HTMLElement).tagName
            if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return

            if (!editor.selectedLayerNodeId) return
            const node = editor.layerNodes.find((n) => n.id === editor.selectedLayerNodeId)
            if (!node) return

            handleDeleteElement(node.svgId)
        }
        window.addEventListener("keydown", handleKeyDown)
        return () => window.removeEventListener("keydown", handleKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editor.selectedLayerNodeId, editor.layerNodes])

    function pushHistory(entry: HistoryEntry) {
        historyRef.current = [...historyRef.current.slice(-49), entry]
        setCanUndo(true)
    }

    const handleMoveElementStart = useCallback((id: string) => {
        const element = editor.elements.find((el) => el.id === id)
        if (element) prevPositionRef.current = { id, x: element.x, y: element.y }
    // editor.elements is captured at render time — this is intentional
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editor.elements])

    function handleMoveElementEnd(elementId: string) {
        const element = editor.elements.find((el) => el.id === elementId)
        if (!element) return
        // 位置が変わっていれば undo 履歴に積む
        const prev = prevPositionRef.current
        if (prev && prev.id === elementId && (prev.x !== element.x || prev.y !== element.y)) {
            pushHistory({ kind: "move", elementId, prevX: prev.x, prevY: prev.y })
        }
        prevPositionRef.current = null
        updateArtifactPosition(elementId, element.x, element.y).catch((err) =>
            console.error("[DesignPage] 座標保存に失敗:", err),
        )
    }

    function handleDeleteElement(elementId: string) {
        // undo 用に削除前のスナップショットを保存
        const element = editor.elements.find((el) => el.id === elementId)
        const nodes = editor.layerNodes.filter((n) => n.svgId === elementId)
        if (element) pushHistory({ kind: "delete", element, nodes })

        editor.deleteElement(elementId)
        // 削除したページ・レイヤーを参照するプロトタイプ設定も取り除く（DB 側は CASCADE で消える）
        prototype.prune(
            editor.elements.filter((el) => el.id !== elementId).map((el) => el.id),
            editor.layerNodes.filter((n) => n.svgId !== elementId).map((n) => n.id),
        )
        deleteGuiArtifact(elementId).catch((err) =>
            console.error("[DesignPage] DB 削除に失敗:", err),
        )
    }

    const handleUndo = useCallback(() => {
        const entry = historyRef.current[historyRef.current.length - 1]
        if (!entry) return
        historyRef.current = historyRef.current.slice(0, -1)
        setCanUndo(historyRef.current.length > 0)

        if (entry.kind === "move") {
            editor.restoreElementPosition(entry.elementId, entry.prevX, entry.prevY)
            updateArtifactPosition(entry.elementId, entry.prevX, entry.prevY).catch((err) =>
                console.error("[DesignPage] undo 座標保存に失敗:", err),
            )
        } else {
            editor.restoreElement(entry.element, entry.nodes)
            saveGuiArtifact(entry.element, entry.nodes, projectId).catch((err) =>
                console.error("[DesignPage] undo 復元保存に失敗:", err),
            )
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [projectId])

    // Ctrl+Z (Windows/Linux) / Cmd+Z (Mac) で undo
    useEffect(() => {
        function handleKeyDown(e: KeyboardEvent) {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
                const tag = (e.target as HTMLElement).tagName
                if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return
                e.preventDefault()
                handleUndo()
            }
        }
        window.addEventListener("keydown", handleKeyDown)
        return () => window.removeEventListener("keydown", handleKeyDown)
    }, [handleUndo])

    // Shift+E でデザイン／プロトタイプを切り替える（Figma と同じショートカット）
    useEffect(() => {
        function handleKeyDown(e: KeyboardEvent) {
            if (!e.shiftKey || e.key.toLowerCase() !== "e" || e.ctrlKey || e.metaKey || e.altKey) return
            const tag = (e.target as HTMLElement).tagName
            if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return
            setMode((m) => (m === "design" ? "prototype" : "design"))
        }
        window.addEventListener("keydown", handleKeyDown)
        return () => window.removeEventListener("keydown", handleKeyDown)
    }, [])


    /** 新しいタブでプレビューを開く。開始ページを省略すると、選択中のページ（なければ最初のページ）から */
    function openPreview(startArtifactId?: string) {
        if (!projectId) return
        const selectedPage = editor.layerNodes.find((n) => n.id === editor.selectedLayerNodeId)?.svgId
        const start = startArtifactId ?? selectedPage ?? editor.elements[0]?.id
        window.open(paths.prototype(projectId, start), "_blank", "noopener")
    }

    function handleImportClick() {
        fileInputRef.current?.click()
    }

    function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0]
        if (!file) return

        file.text()
            // 埋め込み画像が大きいと DB の保存が時間切れになるので、先に縮小する（見た目の大きさは変わらない）
            .then((text) => shrinkSvgImages(text))
            .then(({ svg }) => {
                const result = editor.importSvg(svg)
                if (!result) return
                // DB への保存は非同期で行う
                // 属性は layer_nodes が保存されてから作る（attribute は layer_nodes を参照するため）
                saveGuiArtifact(result.element, result.nodes, projectId)
                    .then(() => attributes.ensureFigmaAttributes(result.element, result.nodes))
                    .catch((err) => {
                        console.error("[DesignPage] DB 保存に失敗:", err)
                        const reason = err instanceof ApiError && typeof (err.body as { error?: unknown })?.error === "string"
                            ? (err.body as { error: string }).error
                            : (err as Error).message
                        editor.showImportError(
                            `${result.element.name} を保存できませんでした（${reason}）。
再読み込みすると消えるので、もう一度取り込んでください。`,
                        )
                    })
            })
            .catch((err) => {
                console.error("[DesignPage] 取り込みに失敗:", err)
                editor.showImportError("ファイルを読み込めませんでした")
            })

        // 同じファイルを再インポートできるようリセット
        event.target.value = ""
    }

    // 層ノードを 1 つも持たない成果物（以前の取り込みで層の解析に失敗したもの）。ツリーから削除できるようにする
    const orphanElements = useMemo(
        () => editor.elements.filter((el) => !editor.layerNodes.some((n) => n.svgId === el.id)),
        [editor.elements, editor.layerNodes],
    )

    // ---- 操作ログ用のラッパー（キャンバスのパン・ズーム、レイヤーの選択） ----
    // Canvas は最新のコールバックを ref で持つので、毎回作り直してよい
    function handlePan(offset: { x: number; y: number }) {
        logger.recordPan(offset)
        editor.pan(offset)
    }

    function handleZoom(point: { x: number; y: number }, factor: number) {
        logger.recordZoom(factor)
        editor.zoomAt(point, factor)
    }

    function selectLayerNodeFrom(source: "tree" | "canvas" | "prototype") {
        return (id: string | null) => {
            // レイヤーの指定を頼まれている間（メジャーの起点・終点など）は、選択を変えずに渡す
            if (pickRequest && id) {
                const problem = pickRequest.onPick(id)
                setPickError(problem)
                if (problem === null) setPickRequest(null)
                return
            }
            const node = id ? editor.layerNodes.find((n) => n.id === id) : undefined
            logger.recordEvent("select", {
                region: source === "tree" ? "layer-tree" : "canvas",
                target: node ? { layerNodeId: node.id, layerName: node.figmaId, layer: node.layer } : null,
                detail: { source, cleared: id === null },
            })
            editor.selectLayerNode(id)
        }
    }

    function handleToggleRationale() {
        logger.recordEvent("rationale_toggle", { region: "toolbar", detail: { visible: !reviewMode } })
        setReviewMode((v) => !v)
    }

    // 選択中のレイヤーノードを取得
    const selectedNode = editor.selectedLayerNodeId
        ? editor.layerNodes.find((n) => n.id === editor.selectedLayerNodeId) ?? null
        : null

    // ノードの種類（フレーム・テキスト…）。レイヤー名の前のアイコンと、属性パネルの見出しに出す
    const nodeKinds = useNodeKinds(editor.elements, editor.layerNodes)
    // 設計根拠が付いたレイヤーをツリーで光らせるのは、構造型で設計根拠を見ているときだけ（それ以外は問い合わせもしない）
    const showRationaleMarks = reviewMode && structureView
    const layerNodeIds = useMemo(
        () => (showRationaleMarks ? editor.layerNodes.map((n) => n.id) : []),
        [editor.layerNodes, showRationaleMarks],
    )
    const rationaleNodeIds = useLayerNodeIdsWithRationales(layerNodeIds)
    // 状態グループ（同じコンポーネントの別の状態）。構造型で設計根拠を見ているときに使う
    const { groups: stateGroups } = useStateGroups(projectId)
    const stateNodeIds = useMemo(() => collectStateNodeIds(stateGroups), [stateGroups])
    // 状態の追加・編集（研究者用）。構造型で設計根拠を見ていて、被験者が課題を解いていないときだけ
    const canManageStates = reviewMode && structureView && experiment.phase !== "answering"
    const selectedNodeKind = selectedNode ? nodeKinds.get(selectedNode.id) ?? null : null

    // 右サイドバーは、ノードを選んでいて、設計根拠の表示がオフのときだけ出す
    const showRightSidebar = selectedNode !== null && !reviewMode

    // 設計根拠コンテナの表示対象（モードによらない）。選択ノードの左右のコンテナに加えて、
    // そのノードを起点とするリンク（画面遷移かオーバレイ）があれば、リンク線の下にそのコンテナも出す
    const rationaleTargets = resolveRationaleTargets(
        selectedNode,
        selectedNode ? prototype.findScreenTransition(selectedNode.id) : null,
        selectedNode ? prototype.findOverlay(selectedNode.id) : null,
    )
    // 構造型で設計根拠を見ているか（リンクの起点の印・リンク線をモードによらず出す）
    const structureReview = reviewMode && structureView

    return (
        <LayerPickContext.Provider value={layerPick}>
        <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
            <AppHeader />
            <div className={sidebarLayoutClass} style={{ overflow: "hidden" }}>
                {/* 左: レイヤーツリーパネル */}
                <LayerTreePanel
                    layerNodes={editor.layerNodes}
                    selectedLayerNodeId={editor.selectedLayerNodeId}
                    onSelectLayerNode={selectLayerNodeFrom("tree")}
                    onImportClick={handleImportClick}
                    onImportLogClick={() => setShowImportModal(true)}
                    onDeleteElement={handleDeleteElement}
                    orphanElements={orphanElements}
                    // リンクの起点の印は、プロトタイプモードと、構造型で設計根拠を見ているときに出す
                    actionNodeIds={mode === "prototype" || structureReview ? actionNodeIds : undefined}
                    nodeKinds={nodeKinds}
                    rationaleNodeIds={showRationaleMarks ? rationaleNodeIds : undefined}
                    stateNodeIds={reviewMode && structureView ? stateNodeIds : undefined}
                    pick={pickRequest ? { prompt: pickRequest.prompt, error: pickError, onCancel: layerPick.cancel } : null}
                />

                {/* 中央: キャンバス */}
                <div style={{ position: "relative", flex: 1, overflow: "hidden" }}>
                    <Canvas
                        viewport={editor.viewport}
                        elements={editor.elements}
                        layerNodes={editor.layerNodes}
                        layerBBoxes={layerBBoxes}
                        selectedLayerNodeId={editor.selectedLayerNodeId}
                        onPan={handlePan}
                        onZoom={handleZoom}
                        onMoveElementStart={handleMoveElementStart}
                        onMoveElement={editor.moveElement}
                        onMoveElementEnd={handleMoveElementEnd}
                        onSelectLayerNode={selectLayerNodeFrom("canvas")}
                        // 設計根拠の表示中は、文字を読みやすくするため点のグリッドを消す
                        showGrid={!reviewMode}
                        // 構造型で設計根拠を見ているときは、設計根拠が付いたレイヤーをツリーと同じ色の枠で囲む
                        rationaleNodeIds={showRationaleMarks ? rationaleNodeIds : undefined}
                        overlay={
                            <>
                                {/* 構造型で設計根拠を見ているとき：選択中のノードのリンク線と、ほかのリンクの起点の印（コンテナの下に描く） */}
                                {structureReview && mode !== "prototype" && (
                                    <PrototypeOverlay
                                        variant="review"
                                        elements={editor.elements}
                                        layerNodes={editor.layerNodes}
                                        layerBBoxes={layerBBoxes}
                                        prototype={prototype.state}
                                        selectedLayerNodeId={editor.selectedLayerNodeId}
                                        zoom={editor.viewport.zoom}
                                    />
                                )}
                                {structureReview && rationaleTargets.map((target) => (
                                    <RationaleContainers
                                        key={rationaleTargetKey(target)}
                                        target={target}
                                        elements={editor.elements}
                                        layerNodes={editor.layerNodes}
                                        layerBBoxes={layerBBoxes}
                                        attributesByNode={attributes.byNode}
                                        nodeKind={selectedNodeKind}
                                        zoom={editor.viewport.zoom}
                                        stateGroups={stateGroups}
                                        projectId={projectId}
                                        // 被験者が課題を解いている間は、状態の追加・編集（研究者用）を出さない
                                        canManageStates={canManageStates}
                                    />
                                ))}
                                {mode === "prototype" && (
                                    <PrototypeOverlay
                                        elements={editor.elements}
                                        layerNodes={editor.layerNodes}
                                        layerBBoxes={layerBBoxes}
                                        prototype={prototype.state}
                                        selectedLayerNodeId={editor.selectedLayerNodeId}
                                        zoom={editor.viewport.zoom}
                                        onSelectTransition={selectLayerNodeFrom("prototype")}
                                    />
                                )}
                            </>
                        }
                    />

                    <ModeToolbar
                        mode={mode}
                        onChangeMode={setMode}
                        canPreview={editor.elements.length > 0}
                        onPreview={() => openPreview()}
                        rationaleVisible={reviewMode}
                        onToggleRationale={handleToggleRationale}
                        canUndo={canUndo}
                        onUndo={handleUndo}
                    />

                    {/* 時系列ベース: プロジェクト全体の設計根拠を時系列順に下部パネルで表示 */}
                    {reviewMode && !structureView && projectId && (
                        <TimelineRationaleView
                            projectId={projectId}
                            // 被験者が課題に回答している間は、ステップの追加・編集・削除を出さない
                            editable={experiment.phase !== "answering"}
                            // 研究者がステップをキャンバスの要素に紐づける（構造型にも出る）
                            linking={{
                                layerNodes: editor.layerNodes,
                                selectedLayerNodeId: editor.selectedLayerNodeId,
                                onSelectLayerNode: selectLayerNodeFrom("canvas"),
                                propertyOptionsOf: (node, code) =>
                                    buildPropertyOptions(code, node, nodeKinds.get(node.id) ?? null, attributes.byNode.get(node.id)),
                                transitionSourceIds,
                            }}
                        />
                    )}

                    {/* プロトタイプ設定の保存失敗（マイグレーション未適用など） */}
                    {mode === "prototype" && prototype.saveError && (
                        <div
                            style={{
                                position: "absolute",
                                bottom: 12,
                                left: "50%",
                                transform: "translateX(-50%)",
                                width: "min(520px, calc(100% - 32px))",
                                padding: "8px 12px",
                                borderRadius: 6,
                                background: vars.color.warningBg,
                                border: "1px solid #7a5600",
                                color: "#ffd27a",
                                fontSize: 12,
                                lineHeight: 1.6,
                                pointerEvents: "none",
                            }}
                        >
                            {prototype.saveError}
                        </div>
                    )}

                    {/* インポートエラートースト（8 秒で自動消去） */}
                    {editor.importError && (
                        <div
                            style={{
                                position: "absolute",
                                bottom: 48,
                                left: "50%",
                                transform: "translateX(-50%)",
                                padding: "8px 16px",
                                borderRadius: 6,
                                background: "#c62828",
                                color: "#fff",
                                fontSize: 13,
                                pointerEvents: "none",
                                whiteSpace: "pre-line",
                                maxWidth: 640,
                            }}
                        >
                            {editor.importError}
                        </div>
                    )}
                </div>

                {/* 右: デザインモードは属性パネル、プロトタイプモードはプロトタイプパネル */}
                {showRightSidebar && mode === "design" && (
                    <AttributePanel
                        node={selectedNode}
                        nodeKind={selectedNodeKind}
                        attributes={attributes.byNode.get(selectedNode.id) ?? []}
                        allAttributes={attributes.byId}
                        layerNodes={editor.layerNodes}
                        isLoading={attributes.isLoading}
                        error={attributes.error}
                    />
                )}
                {showRightSidebar && mode === "prototype" && (
                    <PrototypePanel
                        selectedNode={selectedNode}
                        elements={editor.elements}
                        layerNodes={editor.layerNodes}
                        pageSettings={selectedNode ? prototype.getPageSettings(selectedNode.svgId) : null}
                        transition={selectedNode ? prototype.findScreenTransition(selectedNode.id) : null}
                        overlay={selectedNode ? prototype.findOverlay(selectedNode.id) : null}
                        onUpdatePageSettings={prototype.updatePageSettings}
                        onSetLayerPinMode={prototype.setLayerPinMode}
                        onSetLayerScroll={prototype.setLayerScroll}
                        onSetScreenTransition={prototype.setScreenTransition}
                        onClearScreenTransition={prototype.clearScreenTransition}
                        onSetOverlay={prototype.setOverlay}
                        onClearOverlay={prototype.clearOverlay}
                        onPreview={openPreview}
                    />
                )}

                {/* 右: 構造ビューで選択中のとき、未紐づけ設計根拠パネルも表示 */}
                {reviewMode && structureView && selectedNode && projectId && (
                    <UnlinkedRationalePanel
                        projectId={projectId}
                        targetLayer={selectedNode.layer}
                        layerNodeId={selectedNode.id}
                    />
                )}

                {/* 非表示ファイル入力 */}
                <input
                    ref={fileInputRef}
                    type="file"
                    accept=".svg,image/svg+xml"
                    style={{ display: "none" }}
                    onChange={handleFileChange}
                />
            </div>

            {/* 被験者実験: 右下のボタンから課題ドロワーを開く */}
            {projectId && <ExperimentDrawer experiment={experiment} rationaleView={rationaleView} />}

            {/* 設計根拠ログ一括インポートモーダル */}
            {showImportModal && projectId && (
                <RationaleImportModal
                    projectId={projectId}
                    layerNodes={editor.layerNodes}
                    transitionSourceIds={transitionSourceIds}
                    onClose={() => setShowImportModal(false)}
                />
            )}
        </div>
        </LayerPickContext.Provider>
    )
}
