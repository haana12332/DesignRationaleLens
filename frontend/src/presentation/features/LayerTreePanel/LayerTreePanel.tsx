import { useCallback, useMemo, useState } from "react"

import type { LayerNode } from "@/domain/layerTree"
import { layerDisplayName } from "@/domain/layerTree"
import { LayerIcon } from "@/presentation/components/LayerIcon"
import { Sidebar, SidebarEmpty, SidebarItem } from "@/presentation/components/Sidebar"
import * as styles from "./LayerTreePanel.css"

type Props = {
    layerNodes: readonly LayerNode[]
    selectedLayerNodeId: string | null
    onSelectLayerNode: (id: string | null) => void
    onImportClick: () => void
    onImportLogClick?: () => void
    onDeleteElement: (elementId: string) => void
    /** 層ノードを持たない成果物（層の解析に失敗した古い取り込み）。削除だけできる */
    orphanElements?: readonly { id: string; name: string }[]
    /** 画面遷移かオーバレイが付いているレイヤー（プロトタイプモードのときだけ渡す） */
    actionNodeIds?: ReadonlySet<string>
    /** ノード id → ノードの種類（原子のアイコンをテキスト・画像・ベクターに分ける） */
    nodeKinds?: ReadonlyMap<string, string>
    /** 判断型の設計根拠が付いているレイヤー（名前を強調色にする） */
    rationaleNodeIds?: ReadonlySet<string>
    /** 状態グループに入っているレイヤー（同じコンポーネントの別の状態がある）。印を付ける */
    stateNodeIds?: ReadonlySet<string>
    /**
     * レイヤーを指定してもらっている最中（メジャーの起点・終点など）。
     * このあいだのクリックは選択ではなく指定になる。上に案内を出す
     */
    pick?: { prompt: string; error: string | null; onCancel: () => void } | null
}

type FlatRow = { node: LayerNode; depth: number; hasChildren: boolean }

/** parentId → 子（order 順）。ツリーの組み立てに使う */
function buildChildrenMap(nodes: readonly LayerNode[]): Map<string | null, LayerNode[]> {
    const map = new Map<string | null, LayerNode[]>()
    for (const n of nodes) {
        const list = map.get(n.parentId)
        if (list) list.push(n)
        else map.set(n.parentId, [n])
    }
    for (const list of map.values()) list.sort((a, b) => a.order - b.order)
    return map
}

/**
 * 表示する行を表示順（DFS）とインデント深さ付きで並べる。
 * 折りたたまれた親（expandedIds に無い親）の配下は、子孫ごと行に含めない（DOM に出さない）。
 */
function buildVisibleRows(children: Map<string | null, LayerNode[]>, expandedIds: ReadonlySet<string>): FlatRow[] {
    const rows: FlatRow[] = []

    function walk(parentId: string | null, depth: number) {
        for (const child of children.get(parentId) ?? []) {
            const hasChildren = (children.get(child.id)?.length ?? 0) > 0
            rows.push({ node: child, depth, hasChildren })
            if (hasChildren && expandedIds.has(child.id)) walk(child.id, depth + 1)
        }
    }

    walk(null, 0)
    return rows
}

/** id の子孫すべて（id 自身は含めない） */
function collectDescendants(children: Map<string | null, LayerNode[]>, id: string): Set<string> {
    const result = new Set<string>()
    const stack = [...(children.get(id) ?? [])]
    while (stack.length > 0) {
        const n = stack.pop()!
        result.add(n.id)
        stack.push(...(children.get(n.id) ?? []))
    }
    return result
}

/**
 * 各ノードの開閉状態（expandedIds）。
 * - 初めて現れた親ノードは開いた状態にする（取り込み直後にツリー全体が見える）
 * - キャンバスなどで選択されたノードは、祖先を開いてツリー上に見えるようにする
 */
function useExpandedIds(nodes: readonly LayerNode[], selectedId: string | null) {
    const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(() => new Set())
    // 前回の描画で見たもの。変わったときだけ expandedIds を描画中に直す（effect で setState しない）
    const [seen, setSeen] = useState<{ nodes: readonly LayerNode[] | null; selectedId: string | null; parentIds: ReadonlySet<string> }>(
        { nodes: null, selectedId: null, parentIds: new Set() },
    )

    if (seen.nodes !== nodes || seen.selectedId !== selectedId) {
        const toOpen: string[] = []
        const parentIds = new Set(seen.parentIds)
        for (const n of nodes) {
            if (n.parentId !== null && !parentIds.has(n.parentId)) {
                parentIds.add(n.parentId)
                toOpen.push(n.parentId)
            }
        }
        if (selectedId && selectedId !== seen.selectedId) {
            const byId = new Map(nodes.map((n) => [n.id, n]))
            for (let p = byId.get(selectedId)?.parentId ?? null; p !== null; p = byId.get(p)?.parentId ?? null) toOpen.push(p)
        }
        setSeen({ nodes, selectedId, parentIds })
        if (toOpen.some((id) => !expandedIds.has(id))) setExpandedIds(new Set([...expandedIds, ...toOpen]))
    }

    const toggle = useCallback((id: string) => {
        setExpandedIds((prev) => {
            const next = new Set(prev)
            if (next.has(id)) next.delete(id)
            else next.add(id)
            return next
        })
    }, [])

    return { expandedIds, toggle }
}

/**
 * レイヤーツリーパネル（設計ページの左サイドバー）。
 * インポートしたレイヤーノードを Atomic Design の階層で表示し、クリックで選択する。
 * 名前は接頭辞（P_ T_ O_ M_ A_）を取り除いて表示し、前に種類のアイコン（フレーム・テキスト・画像・ベクター）を付ける。
 * 子を持つノードは矢印で開閉でき（Figma のレイヤーパネルと同じ）、矢印を押しても選択は変わらない。
 * 選択中ノードの子孫はすべて薄く色を付け、判断型の設計根拠が付いたノードは名前を強調色にする。
 * 見た目は要件定義ページと共通の Sidebar を使う。
 */
export function LayerTreePanel({ layerNodes, selectedLayerNodeId, onSelectLayerNode, onImportClick, onImportLogClick, onDeleteElement, orphanElements = [], actionNodeIds, nodeKinds, rationaleNodeIds, stateNodeIds, pick }: Props) {
    const children = useMemo(() => buildChildrenMap(layerNodes), [layerNodes])
    const { expandedIds, toggle } = useExpandedIds(layerNodes, selectedLayerNodeId)
    const rows = useMemo(() => buildVisibleRows(children, expandedIds), [children, expandedIds])
    const descendantIds = useMemo(
        () => (selectedLayerNodeId ? collectDescendants(children, selectedLayerNodeId) : new Set<string>()),
        [children, selectedLayerNodeId],
    )

    return (
        <Sidebar label="レイヤー" logRegion="layer-tree" action={{ label: "+ Import SVG", onClick: onImportClick }}>
            {pick && (
                <div className={styles.pickBanner} role="status" data-layer-pick>
                    <span className={styles.pickPrompt}>📏 {pick.prompt}</span>
                    {pick.error && <span className={styles.pickError}>{pick.error}</span>}
                    <button type="button" className={styles.pickCancel} onClick={pick.onCancel}>
                        やめる（Esc）
                    </button>
                </div>
            )}
            {rows.length === 0 && orphanElements.length === 0 ? (
                <SidebarEmpty>
                    SVG をインポートすると<br />レイヤーが表示されます
                </SidebarEmpty>
            ) : (
                rows.map(({ node, depth, hasChildren }) => (
                    <SidebarItem
                        key={node.id}
                        title={layerDisplayName(node.figmaId)}
                        depth={depth}
                        active={node.id === selectedLayerNodeId}
                        related={descendantIds.has(node.id)}
                        marked={rationaleNodeIds?.has(node.id)}
                        toggle={hasChildren ? { expanded: expandedIds.has(node.id), onToggle: () => toggle(node.id) } : null}
                        leading={<LayerIcon layer={node.layer} nodeKind={nodeKinds?.get(node.id)} figmaId={node.figmaId} />}
                        trailing={
                            (stateNodeIds?.has(node.id) || actionNodeIds?.has(node.id)) && (
                                <>
                                    {stateNodeIds?.has(node.id) && (
                                        <span className={styles.stateMark} title="別の状態あり（状態グループ）">◇</span>
                                    )}
                                    {actionNodeIds?.has(node.id) && (
                                        <span className={styles.actionMark} title="画面遷移・オーバレイあり">↗</span>
                                    )}
                                </>
                            )
                        }
                        actions={
                            // 最上位の層ノード（ページとは限らない）から成果物ごと削除できる
                            node.parentId === null
                                ? [{ label: "削除", icon: "✕", onClick: () => onDeleteElement(node.svgId) }]
                                : undefined
                        }
                        onClick={() => onSelectLayerNode(node.id)}
                    />
                ))
            )}
            {orphanElements.map((el) => (
                <SidebarItem
                    key={el.id}
                    title={`${el.name}（層なし）`}
                    depth={0}
                    leading={<span className={styles.layerBadge.page}>?</span>}
                    actions={[{ label: "削除", icon: "✕", onClick: () => onDeleteElement(el.id) }]}
                />
            ))}
            {onImportLogClick && (
                <div style={{ padding: "6px 8px", borderTop: "1px solid #3d3d3d" }}>
                    <button
                        onClick={onImportLogClick}
                        style={{
                            width: "100%",
                            padding: "5px 8px",
                            fontSize: 11,
                            background: "transparent",
                            border: "1px solid #3d3d3d",
                            borderRadius: 4,
                            color: "#8c8c8c",
                            cursor: "pointer",
                            textAlign: "left",
                        }}
                    >
                        📥 ログをインポート
                    </button>
                </div>
            )}
        </Sidebar>
    )
}
