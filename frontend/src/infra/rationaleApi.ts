import type { Rationale, RationalePayload, TimelineTarget } from "@/domain/designDecision"
import { autoTargetForImport, payloadForChoice, specForCode } from "@/domain/designDecision"
import type { LayerNode } from "@/domain/layerTree"

import { apiClient } from "./apiClient"

/** 保存先。属性は「ノード + attribute_type」で指定する（行がなければサーバーが作る） */
export type RationaleTargetInput =
    | { kind: "component"; layerNodeId: string }
    | { kind: "attribute"; layerNodeId: string; attributeType: string }
    | { kind: "link"; sourceLayerNodeId: string }
    | { kind: "overlay"; overlayId: string }

/** ノードの設計根拠。左（コンポーネント）と右（属性） */
export type NodeRationales = { component: Rationale[]; attributes: Rationale[] }

/** 状態遷移リンク（画面遷移）の設計根拠 */
export type LinkRationales = { link: Rationale[] }

/** オーバレイ設計の設計根拠 */
export type OverlayRationales = { overlay: Rationale[] }

export async function fetchNodeRationales(layerNodeId: string): Promise<NodeRationales> {
    return apiClient.get<NodeRationales>(`/layer-nodes/${layerNodeId}/rationales`)
}

/** 判断型の設計根拠が付いているレイヤーノードの id（与えた id の中から） */
export async function fetchLayerNodeIdsWithRationales(layerNodeIds: readonly string[]): Promise<string[]> {
    if (layerNodeIds.length === 0) return []
    return apiClient.post<string[]>("/layer-nodes/rationale-presence", { layerNodeIds })
}

export async function fetchLinkRationales(sourceLayerNodeId: string): Promise<LinkRationales> {
    return apiClient.get<LinkRationales>(`/links/${sourceLayerNodeId}/rationales`)
}

export async function fetchOverlayRationales(overlayId: string): Promise<OverlayRationales> {
    return apiClient.get<OverlayRationales>(`/overlays/${overlayId}/rationales`)
}

export async function fetchProjectRationales(projectId: string): Promise<Rationale[]> {
    return apiClient.get<Rationale[]>(`/projects/${projectId}/rationales`)
}

export async function createRationale(input: {
    target: RationaleTargetInput
    determineType: string
    content: string
    payload: RationalePayload
    operationContent?: string | null
}): Promise<Rationale> {
    return apiClient.post<Rationale>("/rationales", input)
}

export async function updateRationale(
    id: string,
    input: {
        content: string
        payload: RationalePayload
        operationContent?: string | null
        /** 判断型を変える（時系列型の編集）。省くと変えない */
        determineType?: string
        /** 付け先を変える（時系列型の編集）。null で未紐づけに戻す。省くと変えない */
        target?: RationaleTargetInput | null
    },
): Promise<Rationale> {
    return apiClient.patch<Rationale>(`/rationales/${id}`, input)
}

export async function deleteRationale(id: string): Promise<void> {
    return apiClient.delete<void>(`/rationales/${id}`)
}

export async function fetchUnlinkedRationales(projectId: string, layer?: string): Promise<Rationale[]> {
    const params = layer ? `?layer=${encodeURIComponent(layer)}` : ""
    return apiClient.get<Rationale[]>(`/projects/${projectId}/rationales/unlinked${params}`)
}

export async function linkRationale(id: string, layerNodeId: string): Promise<Rationale> {
    return apiClient.patch<Rationale>(`/rationales/${id}/link`, { layerNodeId })
}

// ----------------------------------------------------------------
// HTML ログからの一括インポート
// ----------------------------------------------------------------

const DETERMINE_TYPE_MAP: Record<string, string> = {
    classOrTokenPurposeDetermineType: "class_or_token_purpose",
    classOrTokenReuseDetermineType: "class_or_token_reuse",
    objectPurposeDetermineType: "object_purpose",
    childCompositionDetermineType: "child_composition",
    staticPropertyDetermineType: "static_property",
    dynamicPropertyDetermineType: "dynamic_property",
    stateTransitionDetermineType: "state_transition",
    arrangementDetermineType: "arrangement",
    statesDetermineType: "state",
    // edit recod の版によっては単数形で書き出される
    stateDetermineType: "state",
    dataInputDetermineType: "data_input",
    targetDeviceDetermineType: "target_device",
}

const LAYER_MAP: Record<string, string> = {
    Page: "page",
    Template: "template",
    Organism: "organism",
    Molecule: "molecule",
    Atom: "atom",
    Attribute: "attribute",
}

/** 時系列型の付け先を API の形にする（属性はまとまりの先頭の attribute_type に付ける） */
export function toTargetInput(target: TimelineTarget | null): RationaleTargetInput | null {
    if (!target) return null
    if (target.kind === "attribute") {
        return { kind: "attribute", layerNodeId: target.layerNodeId, attributeType: target.attributeTypes[0] ?? "" }
    }
    return target
}

export interface ParsedRationaleRow {
    projectId: string
    determineType: string
    content: string
    payload: Record<string, unknown>
    operationContent: string | null
    /** 自動で紐づけた付け先。null なら未紐づけ */
    target: RationaleTargetInput | null
}

export type ImportStats = {
    total: number
    /** ログの要素名から自動で紐づけた件数 */
    linked: number
    unlinked: number
    /** 未紐づけの内訳: 同じ名前の要素が複数ある / 要素が見つからない / その要素には自動で付けられない判断型 */
    unlinkedAmbiguous: number
    unlinkedNotFound: number
    unlinkedUnsupported: number
    rawTotal: number
    skippedNoDetermineType: number
    skippedNoContent: number
}

/**
 * HTML ログをパースして設計根拠行の配列を返す（API 送信前の確認用）。
 * - 変更内容 → タイトル、コメント → 判断型の記録項目（コメント欄）
 * - 要素名が 1 つの要素にだけ一致すれば、その要素に自動で紐づける（構造型にも出る）
 */
export function parseRationaleHtml(
    htmlContent: string,
    layerNodes: readonly LayerNode[],
    transitionSourceIds: ReadonlySet<string> = new Set(),
): { rows: ParsedRationaleRow[]; stats: ImportStats } {
    const parser = new DOMParser()
    const doc = parser.parseFromString(htmlContent, "text/html")
    const rows: ParsedRationaleRow[] = []

    let rawTotal = 0
    let skippedNoDetermineType = 0
    let skippedNoContent = 0
    const unlinkedBy = { ambiguous: 0, not_found: 0, unsupported: 0 }

    for (const tr of Array.from(doc.querySelectorAll("tbody tr"))) {
        const cells = tr.querySelectorAll("td")
        if (cells.length < 10) continue
        rawTotal++

        // 判断の種類（col 7）: Japanese text + <small>codeNameDetermineType</small>
        const decisionCell = cells[7]
        const codeEl = decisionCell.querySelector("small")
        if (!codeEl) {
            skippedNoDetermineType++
            continue
        }
        const rawCode = codeEl.textContent?.trim() ?? ""
        const determineType = DETERMINE_TYPE_MAP[rawCode]
        if (!determineType) {
            skippedNoDetermineType++
            continue
        }

        // コメント（col 9）
        const comment = cells[9].textContent?.trim() ?? ""
        if (!comment) {
            skippedNoContent++
            continue
        }

        // 要素名（col 4）→ 一致する要素が 1 つだけなら自動で紐づける
        const elementName = cells[4].textContent?.trim() ?? ""
        const link = autoTargetForImport(elementName, determineType, layerNodes, transitionSourceIds)
        if (link.status !== "linked") unlinkedBy[link.status]++

        // 対象の階層（col 8）
        const layerCell = cells[8]
        const layerEl = layerCell.querySelector("small")
        const targetLayer = layerEl ? (LAYER_MAP[layerEl.textContent?.trim() ?? ""] ?? null) : null

        // 画像（col 6）
        const imgs = Array.from(cells[6].querySelectorAll("img"))
        const snapshots = imgs.map((img) => ({ dataUrl: img.getAttribute("src") ?? "" })).filter((s) => s.dataUrl)

        // 操作内容 = 変更内容（col 5）だけ。操作の種類（col 2:「プロパティ変更」など）は付けない
        const changes = cells[5].textContent?.trim() ?? ""
        const operationContent = changes || null

        const existing: RationalePayload = {}
        if (snapshots.length > 0) existing.snapshots = snapshots
        if (targetLayer) existing.targetLayer = targetLayer
        // 変更内容 → タイトル（全文）、コメント → その判断型のコメント欄
        const spec = specForCode(determineType, link.target?.kind)
        const { payload, content } = payloadForChoice(spec, { comment, title: changes, existing })

        rows.push({ projectId: "", determineType, content, payload, operationContent, target: toTargetInput(link.target) })
    }

    const linked = rows.filter((r) => r.target !== null).length
    return {
        rows,
        stats: {
            total: rows.length,
            linked,
            unlinked: rows.length - linked,
            unlinkedAmbiguous: unlinkedBy.ambiguous,
            unlinkedNotFound: unlinkedBy.not_found,
            unlinkedUnsupported: unlinkedBy.unsupported,
            rawTotal,
            skippedNoDetermineType,
            skippedNoContent,
        },
    }
}

/** 時系列ログの 1 ステップ（研究者が手で入力する内容） */
export type TimelineStepInput = {
    determineType: string
    content: string
    payload: Record<string, unknown>
    operationContent: string | null
    /** キャンバスで選んだ要素への付け先。null なら未紐づけ */
    target: TimelineTarget | null
}

/**
 * 時系列ログに 1 ステップを追加する（プロジェクト直下。要素を選んでいればその要素にも紐づける）。
 * HTML インポートと同じ保存先なので、一括インポートの API に 1 行だけ送る。
 */
export async function createTimelineStep(projectId: string, step: TimelineStepInput): Promise<void> {
    const { target, ...rest } = step
    await apiClient.post<{ imported: number }>(`/projects/${projectId}/rationales/import`, {
        rows: [{ ...rest, projectId, target: toTargetInput(target) }],
    })
}

/** HTML ログをパースして一括インポート */
export async function importRationalesFromHtml(
    projectId: string,
    htmlContent: string,
    layerNodes: readonly LayerNode[],
    transitionSourceIds: ReadonlySet<string> = new Set(),
): Promise<{ imported: number }> {
    const { rows } = parseRationaleHtml(htmlContent, layerNodes, transitionSourceIds)
    if (rows.length === 0) return { imported: 0 }

    const payload = rows.map((r) => ({ ...r, projectId }))

    // 一度に送れる上限（payload サイズ）を考慮して分割
    const CHUNK = 100
    let imported = 0
    for (let i = 0; i < payload.length; i += CHUNK) {
        const chunk = payload.slice(i, i + CHUNK)
        const result = await apiClient.post<{ imported: number }>(`/projects/${projectId}/rationales/import`, { rows: chunk })
        imported += result.imported
    }
    return { imported }
}
