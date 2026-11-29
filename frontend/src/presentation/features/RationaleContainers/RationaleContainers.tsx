import { useEffect, useRef, useState } from "react"
import type { ReactNode, SyntheticEvent } from "react"

import type { GuiAttribute, NodeKind, RationaleImage, RationalePayload, RecordChoice } from "@/domain/designDecision"
import { findRecordChoice, mainComment } from "@/domain/designDecision"
import type { GuiElement } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"
import type { Overlay } from "@/domain/overlay"
import { OVERLAY_RECORD_CHOICE } from "@/domain/overlay"
import type { ComponentStateGroup } from "@/domain/stateGroup"
import { groupOfNode } from "@/domain/stateGroup"
import type { RationaleTargetInput } from "@/infra/rationaleApi"
import { overlayGeometry, pointOnConnector, transitionGeometry, worldRect } from "@/presentation/features/PrototypeOverlay"
import type { Rect } from "@/presentation/features/PrototypeOverlay"
import type { LocalBboxMap } from "@/presentation/hooks/useLayerBBoxes"
import { useLinkRationales, useNodeRationales, useOverlayRationales, useRationaleMutations } from "@/presentation/hooks/useRationales"

import { linkContainerRect, rationaleContainerRects } from "./layout"
import { MeasurementScope } from "./measurement/MeasurementScope"
import type { ContainerRect, ContainerSide } from "./layout"
import * as styles from "./RationaleContainers.css"
import { LinkSummary } from "./sections/LinkSummary"
import { NodeOverview } from "./sections/NodeOverview"
import { OverlaySummary } from "./sections/OverlaySummary"
import { buildPropertyOptions, propertyTypesOf } from "./sections/propertyOptions"
import { PropertyView } from "./sections/PropertyView"
import { RationaleList } from "./sections/RationaleList"
import { StatesSection } from "./sections/StatesSection"
import type { PropertyOption } from "./sections/RationaleList"
import type { RationaleTarget } from "./target"

type Props = {
    /** 表示対象（resolveRationaleTargets で決める 1 つ）。null なら何も出さない */
    target: RationaleTarget | null
    elements: GuiElement[]
    layerNodes: LayerNode[]
    layerBBoxes: LocalBboxMap
    /** ノード id → そのノードの属性（右コンテナのプロパティの値・目的の予備に使う） */
    attributesByNode: ReadonlyMap<string, readonly GuiAttribute[]>
    /** 選択中ノードの種類（プロパティの選択肢を絞る）。分からなければ null */
    nodeKind: NodeKind | null
    /** キャンバスの倍率（メジャーの線・数字を画面上で一定の大きさにする） */
    zoom: number
    /** プロジェクトの状態グループ。選択中のノードが入っていれば、左コンテナの「状態」欄に状態を並べる */
    stateGroups?: readonly ComponentStateGroup[]
    projectId?: string | null
    /** 状態の追加・編集（研究者用）をできるか。被験者実験の回答中は出さない */
    canManageStates?: boolean
}

const EMPTY_GROUPS: readonly ComponentStateGroup[] = []

/** payload の画像の配列（形が違えば空） */
function asImageList(value: unknown): RationaleImage[] {
    return Array.isArray(value) ? value.filter((v): v is RationaleImage => typeof v === "object" && v !== null && typeof v.dataUrl === "string") : []
}

/** 属性 purpose の値（オブジェクトの目的の設計根拠がまだないときの予備） */
function purposeAttribute(attributes: readonly GuiAttribute[] | undefined): string | null {
    const value = attributes?.find((a) => a.attributeType === "purpose")?.value
    return typeof value === "string" && value.trim() !== "" ? value : null
}

/** 判断型の保存先（コンポーネント・属性・リンク）を API の形にする */
function toTarget(choice: RecordChoice, node: LayerNode, property: PropertyOption | null): RationaleTargetInput {
    // まとまり（位置・サイズ・テキスト）は先頭の属性の行に付ける
    if (choice.target === "attribute") return { kind: "attribute", layerNodeId: node.id, attributeType: property?.attributeTypes[0] ?? "" }
    if (choice.target === "link") return { kind: "link", sourceLayerNodeId: node.id }
    return { kind: "component", layerNodeId: node.id }
}

/**
 * 設計根拠のコンテナ。Canvas の overlay（ワールド座標の <g> の中）に描くので、パン・ズームに追従する。
 * - ノード（デザインモード）… 選択中ノードが属する GUI 成果物の左（コンポーネント）と右（属性）
 * - リンク（プロトタイプモード）… 選択中ノードのリンク線（画面遷移・オーバレイ）の中点の下に 1 つ
 * 選択中の GUI 以外には出さない。
 */
export function RationaleContainers(props: Props) {
    const { target } = props
    if (!target) return null
    // ノードやリンクが変わったら編集中の状態を捨てる
    if (target.kind === "node") return <NodeContainers key={target.node.id} {...props} node={target.node} />
    if (target.kind === "overlay") return <OverlayLinkContainer key={target.overlay.id} {...props} node={target.node} overlay={target.overlay} />
    return <LinkContainer key={target.node.id} {...props} node={target.node} transition={target.transition} />
}

function NodeContainers({
    node, elements, layerNodes, layerBBoxes, attributesByNode, nodeKind, zoom, stateGroups, projectId, canManageStates = false,
}: Props & { node: LayerNode }) {
    const query = useNodeRationales(node.id)
    const { create, update, remove } = useRationaleMutations()
    const [editingPurpose, setEditingPurpose] = useState(false)
    // 状態グループ（同じコンポーネントの別の状態）。左コンテナの「状態」欄に並べる
    const groups = stateGroups ?? EMPTY_GROUPS
    const group = groupOfNode(groups, node.id)
    // 目的がまだなければ、基本状態の目的を代わりに出す
    const baseState = group?.states.find((s) => s.isBase && s.layerNodeId !== node.id) ?? null
    const baseQuery = useNodeRationales(baseState?.layerNodeId ?? null)

    const element = elements.find((e) => e.id === node.svgId)
    if (!element) return null
    // 選択中のコンポーネントの位置（ワールド座標）。コンテナをその真横に出す
    const component = worldRect(node.id, layerNodes, elements, layerBBoxes)
    const [left, right] = rationaleContainerRects(element, component)
    // コンポーネントとコンテナをつなぐ線の高さ（見出しのあたり）
    const leaderY = component ? component.y + Math.min(component.height / 2, 24) : null

    const componentItems = query.data?.component ?? []
    const purposeRationale = componentItems.find((r) => r.determineType === "object_creation") ?? null
    const purposeChoice = findRecordChoice("object_creation", "component")!
    const attributes = attributesByNode.get(node.id)
    const valueOf = (code: string) => attributes?.find((a) => a.attributeType === code)?.value

    // プロパティの選択肢（時系列型の編集と共通）
    const propertyOptions = (code: string): PropertyOption[] => buildPropertyOptions(code, node, nodeKind, attributes)

    const handlers = {
        onCreate: async (choice: RecordChoice, payload: RationalePayload, property: PropertyOption | null) => {
            await create.mutateAsync({
                target: toTarget(choice, node, property),
                determineType: choice.code,
                content: mainComment(choice.spec, payload),
                // どの属性についての根拠か（まとまりなら複数）
                payload: property ? { ...payload, properties: property.attributeTypes } : payload,
            })
        },
        onUpdate: async (rationale: { id: string; payload: RationalePayload }, choice: RecordChoice, payload: RationalePayload) => {
            // 編集では記録項目だけを書き換えるので、プロパティ（properties）は元のまま残す
            const properties = rationale.payload.properties
            await update.mutateAsync({
                id: rationale.id,
                content: mainComment(choice.spec, payload),
                payload: properties ? { ...payload, properties } : payload,
            })
        },
        onDelete: async (rationale: { id: string }) => {
            await remove.mutateAsync(rationale.id)
        },
    }

    async function savePurpose(text: string, images: RationaleImage[]) {
        // 目的は空でも保存できる。まだ記録がなく、文章も画像もなければ、空の記録は作らずに閉じる
        if (!purposeRationale && text === "" && images.length === 0) {
            setEditingPurpose(false)
            return
        }
        // 取り込んだ記録時の画面・タイトルなどは残す
        const payload = { ...(purposeRationale?.payload ?? {}), comment: text, images }
        if (purposeRationale) await handlers.onUpdate(purposeRationale, purposeChoice, payload)
        else await handlers.onCreate(purposeChoice, payload, null)
        setEditingPurpose(false)
    }

    const isPurpose = (c: RecordChoice) => c.code === "object_creation" && c.target === "component"

    const ownPurpose =
        (typeof purposeRationale?.payload.comment === "string" && purposeRationale.payload.comment) || purposeAttribute(attributes)
    let basePurpose: { text: string; stateName: string } | null = null
    if (!ownPurpose && baseState) {
        const r = baseQuery.data?.component.find((x) => x.determineType === "object_creation")
        const text =
            (typeof r?.payload.comment === "string" && r.payload.comment) || purposeAttribute(attributesByNode.get(baseState.layerNodeId))
        if (text) basePurpose = { text, stateName: baseState.stateName }
    }

    return (
        <MeasurementScope node={node} elements={elements} layerNodes={layerNodes} layerBBoxes={layerBBoxes} zoom={zoom}>
            {component && leaderY !== null && (
                <>
                    <line className={styles.leader} x1={left.x + left.width} y1={leaderY} x2={component.x} y2={leaderY} />
                    <line className={styles.leader} x1={component.x + component.width} y1={leaderY} x2={right.x} y2={leaderY} />
                </>
            )}
            {/* 左: 対象コンポーネント・目的 + コンポーネントの設計根拠 + 状態 */}
            <Container rect={left} side="left">
                <NodeOverview
                    nodeKind={nodeKind}
                    node={node}
                    purposeImages={asImageList(purposeRationale?.payload.images)}
                    purpose={ownPurpose || null}
                    purposeFallback={basePurpose}
                    editingPurpose={editingPurpose}
                    onStartEditPurpose={() => setEditingPurpose(true)}
                    onCancelPurpose={() => setEditingPurpose(false)}
                    onSavePurpose={savePurpose}
                />
                <RationaleList
                    title="コンポーネントの設計根拠"
                    view="component"
                    place={node.layer}
                    items={componentItems}
                    // 目的は上の「目的」で扱う。＋ で選んだら、そこを編集状態にする
                    hide={isPurpose}
                    onPick={(c) => {
                        if (!isPurpose(c)) return false
                        setEditingPurpose(true)
                        return true
                    }}
                    {...handlers}
                    emptyText="＋ から設計根拠を追加できます"
                    loading={query.isLoading}
                    error={query.error}
                />
                <StatesSection
                    projectId={projectId ?? null}
                    node={node}
                    group={group}
                    groups={groups}
                    elements={elements}
                    layerNodes={layerNodes}
                    layerBBoxes={layerBBoxes}
                    canManage={canManageStates && !!projectId}
                />
            </Container>

            {/* 右: 属性の設計根拠 */}
            <Container rect={right} side="right">
                <RationaleList
                    title="属性の設計根拠"
                    view="attribute"
                    place={node.layer}
                    items={query.data?.attributes ?? []}
                    {...handlers}
                    propertyOptions={propertyOptions}
                    renderProperty={(r) => {
                        const types = propertyTypesOf(r)
                        return types.length > 0 ? <PropertyView attributeTypes={types} valueOf={valueOf} /> : null
                    }}
                    emptyText="＋ から属性の設計根拠を追加できます"
                    loading={query.isLoading}
                    error={query.error}
                />
            </Container>
        </MeasurementScope>
    )
}

function LinkContainer({
    node, transition, elements, layerNodes, layerBBoxes, zoom,
}: Props & { node: LayerNode; transition: Extract<RationaleTarget, { kind: "link" }>["transition"] }) {
    const query = useLinkRationales(node.id)
    const { create, update, remove } = useRationaleMutations()

    const geometry = transitionGeometry(transition, layerNodes, elements, layerBBoxes)
    if (!geometry) return null

    return (
        <MeasurementScope node={node} elements={elements} layerNodes={layerNodes} layerBBoxes={layerBBoxes} zoom={zoom}>
        <LinkFrame geometry={geometry}>
                <LinkSummary node={node} transition={transition} elements={elements} layerNodes={layerNodes} />
                <RationaleList
                    title="リンクの設計根拠"
                    view="link"
                    place="link"
                    items={query.data?.link ?? []}
                    onCreate={async (choice, payload, property) => {
                        await create.mutateAsync({
                            target: toTarget(choice, node, property),
                            determineType: choice.code,
                            content: mainComment(choice.spec, payload),
                            payload,
                        })
                    }}
                    onUpdate={async (rationale, choice, payload) => {
                        await update.mutateAsync({ id: rationale.id, content: mainComment(choice.spec, payload), payload })
                    }}
                    onDelete={async (rationale) => {
                        await remove.mutateAsync(rationale.id)
                    }}
                    emptyText="＋ から設計根拠を追加できます"
                    loading={query.isLoading}
                    error={query.error}
                />
        </LinkFrame>
        </MeasurementScope>
    )
}

/** オーバレイのリンク（緑の破線）の設計根拠。4 つの属性の値と、オーバレイ設計の設計根拠（コメント・画像） */
function OverlayLinkContainer({
    node, overlay, elements, layerNodes, layerBBoxes, zoom,
}: Props & { node: LayerNode; overlay: Overlay }) {
    const query = useOverlayRationales(overlay.id)
    const { create, update, remove } = useRationaleMutations()

    const geometry = overlayGeometry(overlay, layerNodes, elements, layerBBoxes)
    if (!geometry) return null

    return (
        <MeasurementScope node={node} elements={elements} layerNodes={layerNodes} layerBBoxes={layerBBoxes} zoom={zoom}>
        <LinkFrame geometry={geometry} title="オーバレイ設計">
            <OverlaySummary node={node} overlay={overlay} elements={elements} layerNodes={layerNodes} />
            <RationaleList
                title="オーバレイの設計根拠"
                choices={[OVERLAY_RECORD_CHOICE]}
                items={query.data?.overlay ?? []}
                onCreate={async (choice, payload) => {
                    await create.mutateAsync({
                        target: { kind: "overlay", overlayId: overlay.id },
                        determineType: choice.code,
                        content: mainComment(choice.spec, payload),
                        payload,
                    })
                }}
                onUpdate={async (rationale, choice, payload) => {
                    await update.mutateAsync({ id: rationale.id, content: mainComment(choice.spec, payload), payload })
                }}
                onDelete={async (rationale) => {
                    await remove.mutateAsync(rationale.id)
                }}
                emptyText="＋ からコメントと画像を記録できます"
                loading={query.isLoading}
                error={query.error}
            />
        </LinkFrame>
        </MeasurementScope>
    )
}

/**
 * リンク線の下に出すコンテナと、線からの引き出し線。
 * 線があれば中点、ない（戻る など）ならホットスポットの下端中央を基準にする。
 */
function LinkFrame({
    geometry, title = "設計根拠", children,
}: { geometry: { from: Rect; connector: Parameters<typeof pointOnConnector>[0] | null }; title?: string; children: ReactNode }) {
    const { from, connector } = geometry
    const anchor = connector ? pointOnConnector(connector, 0.5) : { x: from.x + from.width / 2, y: from.y + from.height }
    const rect = linkContainerRect(anchor)

    return (
        <g>
            {/* 線（基準点）とコンテナをつなぐ引き出し線 */}
            <line className={styles.leader} x1={anchor.x} y1={anchor.y} x2={anchor.x} y2={rect.y} />
            <circle className={styles.leaderDot} cx={anchor.x} cy={anchor.y} r={4} />
            <Container rect={rect} title={title}>{children}</Container>
        </g>
    )
}

type ContainerProps = {
    rect: Omit<ContainerRect, "side">
    /** 見出し。なければ見出し行を出さない */
    title?: string
    side?: ContainerSide
    children?: ReactNode
}

/** キャンバスのパン・選択・ズームに渡さない（コンテナの中で入力・スクロールするため） */
const stop = (e: SyntheticEvent) => e.stopPropagation()

/** コンテナの外枠（見出しと本文）。中身は children で渡す。高さは中身に合わせる */
export function Container({ rect, title, side, children }: ContainerProps) {
    const ref = useRef<HTMLElement>(null)
    const [height, setHeight] = useState<number | null>(null)

    // foreignObject は高さを決めないと中身が切れるので、中身の高さを測って合わせる
    useEffect(() => {
        const el = ref.current
        if (!el) return
        // offsetHeight はキャンバスのズーム（transform）の影響を受けない本来の高さ
        const observer = new ResizeObserver(() => setHeight(el.offsetHeight))
        observer.observe(el)
        return () => observer.disconnect()
    }, [])

    return (
        <foreignObject x={rect.x} y={rect.y} width={rect.width} height={height ?? rect.height}>
            <section
                ref={ref}
                className={styles.container}
                data-side={side}
                data-log-region="rationale-container"
                data-log-id={`rationale-container:${title ?? side ?? "body"}`}
                // クリック・ドラッグはキャンバス（パン・選択）に渡さない。ホイールはキャンバスのパン・ズームに使う
                onPointerDown={stop}
                onPointerUp={stop}
                onClick={stop}
                onDoubleClick={stop}
            >
                {title && <header className={styles.header}>{title}</header>}
                <div className={styles.body}>{children}</div>
            </section>
        </foreignObject>
    )
}
